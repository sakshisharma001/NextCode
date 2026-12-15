import base64
import unittest
from unittest.mock import MagicMock, patch

import httpx
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.models import Base, User
from app.routes.execution import get_runner_languages, run_code
from app.routes.problems import get_problem_detail, save_code_draft
from app.schemas import DraftSaveRequest, ExecutionRunRequest
from app.services.judge0_client import _LANGUAGE_CACHE
from app.services.problem_matcher import match_problem_slug


class Day5AndDay6Tests(unittest.TestCase):
    def setUp(self) -> None:
        _LANGUAGE_CACHE.clear()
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

    def test_problem_matcher_by_url_and_title(self) -> None:
        self.assertEqual(
            match_problem_slug("Some Custom Name", "https://leetcode.com/problems/minimum-size-subarray-sum/"),
            "minimum-size-subarray-sum",
        )
        self.assertEqual(
            match_problem_slug("Minimum Size Subarray Sum", ""),
            "minimum-size-subarray-sum",
        )
        self.assertEqual(
            match_problem_slug("Two Sum", "https://leetcode.com/problems/two-sum/"),
            "two-sum",
        )
        self.assertIsNone(
            match_problem_slug("Custom Segment Tree Query", "https://example.com/custom-segment-tree")
        )

    def test_4_language_draft_save_and_restore(self) -> None:
        save_code_draft(
            slug="minimum-size-subarray-sum",
            language="python",
            payload=DraftSaveRequest(code="print('python draft')"),
            db=self.db,
            current_user=self.user,
        )
        save_code_draft(
            slug="minimum-size-subarray-sum",
            language="cpp",
            payload=DraftSaveRequest(code="// cpp draft"),
            db=self.db,
            current_user=self.user,
        )

        fresh_db = self.SessionLocal()
        try:
            detail = get_problem_detail(
                slug="minimum-size-subarray-sum",
                db=fresh_db,
                current_user=self.user,
            )
            self.assertEqual(detail.drafts["python"], "print('python draft')")
            self.assertEqual(detail.drafts["cpp"], "// cpp draft")
            self.assertIn("class Solution", detail.drafts["java"])
            self.assertIn("function minSubArrayLen", detail.drafts["javascript"])
        finally:
            fresh_db.close()

    def test_judge0_offline_returns_503_and_never_runs_locally(self) -> None:
        with patch("app.services.judge0_client.httpx.Client") as mock_client_cls:
            mock_client = MagicMock()
            mock_client.get.side_effect = httpx.ConnectError("Connection refused")
            mock_client_cls.return_value.__enter__.return_value = mock_client

            status = get_runner_languages()
            self.assertFalse(status.runner_reachable)

            with self.assertRaises(HTTPException) as ctx:
                run_code(
                    ExecutionRunRequest(
                        language="python",
                        source_code="print(42)",
                        stdin="",
                    ),
                    _=self.user,
                )
            self.assertEqual(ctx.exception.status_code, 503)

    def test_judge0_mocked_language_discovery_and_run(self) -> None:
        languages_payload = [
            {"id": 54, "name": "C++ (GCC 9.2.0)"},
            {"id": 62, "name": "Java (OpenJDK 13.0.1)"},
            {"id": 71, "name": "Python (3.8.1)"},
            {"id": 63, "name": "JavaScript (Node.js 12.14.0)"},
        ]
        submission_payload = {
            "status": {"id": 3, "description": "Accepted"},
            "stdout": base64.b64encode(b"2\n").decode("ascii"),
            "stderr": None,
            "compile_output": None,
            "time": "0.02",
            "memory": 9400,
        }

        lang_resp = MagicMock()
        lang_resp.json.return_value = languages_payload
        lang_resp.raise_for_status.return_value = None

        sub_resp = MagicMock()
        sub_resp.json.return_value = submission_payload
        sub_resp.raise_for_status.return_value = None

        with patch("app.services.judge0_client.httpx.Client") as mock_client_cls:
            mock_client = MagicMock()
            mock_client.get.return_value = lang_resp
            mock_client.post.return_value = sub_resp
            mock_client_cls.return_value.__enter__.return_value = mock_client

            lang_status = get_runner_languages()
            self.assertTrue(lang_status.runner_reachable)
            self.assertTrue(all(item.verified_on_runner for item in lang_status.languages))

            result = run_code(
                ExecutionRunRequest(
                    language="python",
                    source_code="print(2)",
                    stdin="7\n",
                ),
                _=self.user,
            )
            self.assertEqual(result.judge0_language_id, 71)
            self.assertEqual(result.status_description, "Accepted")
            self.assertEqual(result.stdout, "2\n")


if __name__ == "__main__":
    unittest.main()
