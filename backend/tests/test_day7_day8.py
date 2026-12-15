import subprocess
import sys
import unittest
from unittest.mock import patch

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.data.problem_bank import get_problem
from app.models import Base, Sheet, SheetRow, User
from app.routes.execution import list_submissions, submit_code
from app.schemas import ExecutionRunResponse, ExecutionSubmitRequest
from app.services.code_wrappers import wrap_user_code

PYTHON_OPTIMAL = """\
class Solution:
    def minSubArrayLen(self, target: int, nums: list[int]) -> int:
        left = 0
        total = 0
        ans = len(nums) + 1
        for right, val in enumerate(nums):
            total += val
            while total >= target:
                ans = min(ans, right - left + 1)
                total -= nums[left]
                left += 1
        return 0 if ans > len(nums) else ans
"""

JS_OPTIMAL = """\
function minSubArrayLen(target, nums) {
    let left = 0, total = 0, ans = nums.length + 1;
    for (let right = 0; right < nums.length; right++) {
        total += nums[right];
        while (total >= target) {
            ans = Math.min(ans, right - left + 1);
            total -= nums[left++];
        }
    }
    return ans > nums.length ? 0 : ans;
}
"""


class Day7AndDay8Tests(unittest.TestCase):
    def setUp(self) -> None:
        self.engine = create_engine(
            "sqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(bind=self.engine)
        self.SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=self.engine)
        self.db: Session = self.SessionLocal()
        self.user = User(name="Sakshi", email="sakshi@test.dev", password_hash="x", role="student")
        self.db.add(self.user)
        self.db.commit()
        self.db.refresh(self.user)

    def tearDown(self) -> None:
        self.db.close()
        Base.metadata.drop_all(bind=self.engine)
        self.engine.dispose()

    def test_all_4_language_wrappers_generate_clean_drivers(self) -> None:
        cpp_wrapped = wrap_user_code(
            "minimum-size-subarray-sum",
            "cpp",
            "class Solution { public: int minSubArrayLen(int t, vector<int>& n) { return 0; } };",
        )
        self.assertIn("int main()", cpp_wrapped)
        self.assertIn("sol.minSubArrayLen(target, nums)", cpp_wrapped)

        java_wrapped = wrap_user_code(
            "minimum-size-subarray-sum",
            "java",
            "public class Solution { public int minSubArrayLen(int t, int[] n) { return 0; } }",
        )
        self.assertIn("public class Main", java_wrapped)
        self.assertNotIn("public class Solution", java_wrapped)
        self.assertIn("class Solution", java_wrapped)

    def test_python_and_js_drivers_pass_all_problem_test_cases(self) -> None:
        problem = get_problem("minimum-size-subarray-sum")
        assert problem is not None

        py_wrapped = wrap_user_code("minimum-size-subarray-sum", "python", PYTHON_OPTIMAL)
        js_wrapped = wrap_user_code("minimum-size-subarray-sum", "javascript", JS_OPTIMAL)

        for tc in problem.test_cases:
            py_proc = subprocess.run(
                [sys.executable, "-c", py_wrapped],
                input=tc.stdin,
                text=True,
                capture_output=True,
                check=True,
            )
            self.assertEqual(py_proc.stdout.strip(), tc.expected_output)

            js_proc = subprocess.run(
                ["node", "-e", js_wrapped],
                input=tc.stdin,
                text=True,
                capture_output=True,
                check=True,
            )
            self.assertEqual(js_proc.stdout.strip(), tc.expected_output)

    def test_submit_accepted_and_history_saved(self) -> None:
        sheet = Sheet(
            user_id=self.user.id,
            title="Test",
            filename="t.csv",
            file_type="csv",
            question_col="Question",
            rows=[
                SheetRow(
                    row_order=0,
                    question="Minimum Size Subarray Sum",
                    topic="Sliding Window",
                    link="",
                    status="todo",
                    notes="",
                )
            ],
        )
        self.db.add(sheet)
        self.db.commit()

        problem = get_problem("minimum-size-subarray-sum")
        assert problem is not None
        expected_outputs = [tc.expected_output for tc in problem.test_cases]
        calls = iter(expected_outputs)

        def fake_judge0(language, source_code, stdin=""):
            return ExecutionRunResponse(
                language=language,
                judge0_language_id=71,
                judge0_language_name="Python (3.8.1)",
                status_id=3,
                status_description="Accepted",
                stdout=next(calls) + "\n",
                stderr="",
                compile_output="",
            )

        with patch("app.routes.execution.execute_on_judge0", side_effect=fake_judge0):
            res = submit_code(
                ExecutionSubmitRequest(
                    problem_slug="minimum-size-subarray-sum",
                    language="python",
                    source_code=PYTHON_OPTIMAL,
                ),
                db=self.db,
                current_user=self.user,
            )

        self.assertEqual(res.verdict, "Accepted")
        self.assertEqual(res.passed_count, len(problem.test_cases))
        self.assertEqual(res.total_count, len(problem.test_cases))
        self.assertTrue(res.saved_to_db)

        self.db.refresh(sheet.rows[0])
        self.assertEqual(sheet.rows[0].status, "solved")

        history = list_submissions("minimum-size-subarray-sum", db=self.db, current_user=self.user)
        self.assertEqual(len(history), 1)
        self.assertEqual(history[0].verdict, "Accepted")

    def test_submit_wrong_answer_and_error_normalization(self) -> None:
        with patch(
            "app.routes.execution.execute_on_judge0",
            return_value=ExecutionRunResponse(
                language="cpp",
                judge0_language_id=54,
                judge0_language_name="C++ (GCC 9.2.0)",
                status_id=3,
                status_description="Accepted",
                stdout="99\n",
                stderr="",
                compile_output="",
            ),
        ):
            wa = submit_code(
                ExecutionSubmitRequest(
                    problem_slug="minimum-size-subarray-sum",
                    language="cpp",
                    source_code="class Solution {};",
                ),
                db=self.db,
                current_user=self.user,
            )
        self.assertEqual(wa.verdict, "Wrong Answer")
        self.assertEqual(wa.passed_count, 0)
        self.assertEqual(wa.expected_output, "2")
        self.assertEqual(wa.actual_output, "99")

        for status_id, expected_verdict in (
            (6, "Compilation Error"),
            (5, "Time Limit Exceeded"),
            (11, "Runtime Error"),
        ):
            with patch(
                "app.routes.execution.execute_on_judge0",
                return_value=ExecutionRunResponse(
                    language="java",
                    judge0_language_id=62,
                    judge0_language_name="Java",
                    status_id=status_id,
                    status_description="Error",
                    stdout="",
                    stderr="boom",
                    compile_output="syntax error" if status_id == 6 else "",
                ),
            ):
                err_res = submit_code(
                    ExecutionSubmitRequest(
                        problem_slug="minimum-size-subarray-sum",
                        language="java",
                        source_code="class Solution {}",
                    ),
                    db=self.db,
                    current_user=self.user,
                )
            self.assertEqual(err_res.verdict, expected_verdict)


if __name__ == "__main__":
    unittest.main()
