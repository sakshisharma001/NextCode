import asyncio
import io
import unittest

from fastapi import HTTPException, UploadFile
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.models import Base, User
from app.routes.sheets import get_sheet, import_sheet, list_sheets, update_sheet_row
from app.schemas import SheetRowUpdateRequest


class SheetsPersistenceTests(unittest.TestCase):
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

    def test_import_update_and_refresh_restore_preserves_order(self) -> None:
        csv_bytes = (
            "Topic,Question,Problem Link\n"
            "Sliding Window,Minimum Size Subarray Sum,https://leetcode.com/problems/minimum-size-subarray-sum/\n"
            "Arrays,Two Sum,https://leetcode.com/problems/two-sum/\n"
            "Sliding Window,Longest Substring Without Repeating Characters,https://leetcode.com/problems/longest-substring-without-repeating-characters/\n"
        ).encode("utf-8")
        upload = UploadFile(filename="my_sheet.csv", file=io.BytesIO(csv_bytes))

        imported = asyncio.run(
            import_sheet(
                file=upload,
                question_col="Question",
                topic_col="Topic",
                link_col="Problem Link",
                title="Placement Prep",
                db=self.db,
                current_user=self.user,
            )
        )

        self.assertEqual(imported.title, "Placement Prep")
        self.assertEqual([r.row_order for r in imported.rows], [0, 1, 2])
        self.assertEqual(imported.rows[0].question, "Minimum Size Subarray Sum")

        first_row_id = imported.rows[0].id
        updated = update_sheet_row(
            row_id=first_row_id,
            payload=SheetRowUpdateRequest(status="solved", notes="O(n) sliding window"),
            db=self.db,
            current_user=self.user,
        )
        self.assertEqual(updated.status, "solved")
        self.assertEqual(updated.notes, "O(n) sliding window")

        # Simulate browser refresh: fetch sheet list and full sheet detail with a fresh session.
        fresh_db = self.SessionLocal()
        try:
            summaries = list_sheets(db=fresh_db, current_user=self.user)
            self.assertEqual(len(summaries), 1)
            self.assertEqual(summaries[0].solved_count, 1)
            self.assertEqual(summaries[0].total_rows, 3)

            restored = get_sheet(sheet_id=imported.id, db=fresh_db, current_user=self.user)
            self.assertEqual([r.row_order for r in restored.rows], [0, 1, 2])
            self.assertEqual(restored.rows[0].status, "solved")
            self.assertEqual(restored.rows[0].notes, "O(n) sliding window")
            self.assertEqual(restored.rows[1].status, "todo")
        finally:
            fresh_db.close()

    def test_import_rejects_unknown_question_column(self) -> None:
        upload = UploadFile(filename="sheet.csv", file=io.BytesIO(b"Topic,Question\nArrays,Two Sum\n"))
        with self.assertRaises(HTTPException) as ctx:
            asyncio.run(
                import_sheet(
                    file=upload,
                    question_col="MissingCol",
                    topic_col="Topic",
                    link_col=None,
                    title=None,
                    db=self.db,
                    current_user=self.user,
                )
            )
        self.assertEqual(ctx.exception.status_code, 400)


if __name__ == "__main__":
    unittest.main()
