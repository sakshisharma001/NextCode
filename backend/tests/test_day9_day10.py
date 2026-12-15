import unittest

from app.models import User
from app.routes.problems import ask_line_doubt, get_problem_dry_run, review_accepted_code
from app.schemas import ApproachReviewRequest, DryRunRequest, LineDoubtRequest

DUMMY_USER = User(id=1, name="Sakshi", email="sakshi@test.dev", password_hash="x", role="student")


class Day9AndDay10Tests(unittest.TestCase):
    def test_dry_run_steps_en_and_hinglish(self) -> None:
        en_res = get_problem_dry_run(
            "minimum-size-subarray-sum",
            DryRunRequest(failing_input="target = 7, nums = [2, 3, 1, 2, 4, 3]", ui_lang="en"),
            _=DUMMY_USER,
        )
        self.assertEqual(len(en_res.steps), 6)
        self.assertEqual(en_res.steps[-1].best_len, "2")

        hi_res = get_problem_dry_run(
            "minimum-size-subarray-sum",
            DryRunRequest(failing_input="target = 11, nums = [1, 1, 1, 1, 1, 1]", ui_lang="hinglish"),
            _=DUMMY_USER,
        )
        self.assertEqual(len(hi_res.steps), 3)
        self.assertIn("0", hi_res.steps[-1].best_len)

    def test_line_doubt_contextual_matching(self) -> None:
        if_doubt = ask_line_doubt(
            "minimum-size-subarray-sum",
            LineDoubtRequest(
                language="python",
                start_line=5,
                end_line=6,
                selected_code="if total >= target:",
                ui_lang="hinglish",
            ),
            _=DUMMY_USER,
        )
        self.assertEqual(if_doubt.topic_tag, "Shrink Condition (if vs while)")
        self.assertIn("while", if_doubt.tip)

        len_doubt = ask_line_doubt(
            "minimum-size-subarray-sum",
            LineDoubtRequest(
                language="cpp",
                start_line=8,
                end_line=8,
                selected_code="ans = min(ans, right - left);",
                ui_lang="en",
            ),
            _=DUMMY_USER,
        )
        self.assertEqual(len_doubt.topic_tag, "Window Length Formula")
        self.assertIn("+ 1", len_doubt.explanation)

    def test_accepted_approach_detection_python_ast_and_brace_langs(self) -> None:
        py_brute = (
            "class Solution:\n"
            "    def minSubArrayLen(self, target, nums):\n"
            "        for i in range(len(nums)):\n"
            "            for j in range(i, len(nums)):\n"
            "                pass\n"
            "        return 0\n"
        )
        brute_review = review_accepted_code(
            "minimum-size-subarray-sum",
            ApproachReviewRequest(language="python", source_code=py_brute, ui_lang="en"),
            _=DUMMY_USER,
        )
        self.assertEqual(brute_review.time_complexity, "O(n^2)")
        self.assertIn("Sliding Window", brute_review.better_approach)

        py_opt = (
            "class Solution:\n"
            "    def minSubArrayLen(self, target, nums):\n"
            "        for r, x in enumerate(nums):\n"
            "            while total >= target:\n"
            "                pass\n"
            "        return 0\n"
        )
        opt_review = review_accepted_code(
            "minimum-size-subarray-sum",
            ApproachReviewRequest(language="python", source_code=py_opt, ui_lang="hinglish"),
            _=DUMMY_USER,
        )
        self.assertEqual(opt_review.time_complexity, "O(n)")
        self.assertIn("Optimal Sliding Window", opt_review.detected_approach)

        cpp_opt = "for (int r = 0; r < n; r++) { while (sum >= target) { left++; } }"
        cpp_review = review_accepted_code(
            "minimum-size-subarray-sum",
            ApproachReviewRequest(language="cpp", source_code=cpp_opt, ui_lang="en"),
            _=DUMMY_USER,
        )
        self.assertEqual(cpp_review.time_complexity, "O(n)")


if __name__ == "__main__":
    unittest.main()
