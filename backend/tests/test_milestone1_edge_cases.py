import asyncio
import io
import unittest

import openpyxl
from fastapi import HTTPException, UploadFile
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.models import Base, User
from app.routes.sheets import import_sheet, preview_sheet, update_sheet_row
from app.schemas import SheetRowUpdateRequest


def _make_xlsx_upload(filename: str, rows: list[list[object]]) -> UploadFile:
    wb = openpyxl.Workbook()
    ws = wb.active
    for row in rows:
        ws.append(row)
    buf = io.BytesIO()
    wb.save(buf)
    wb.close()
    buf.seek(0)
    return UploadFile(filename=filename, file=buf)


class Milestone1EdgeCaseTests(unittest.TestCase):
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

    def test_tricky_1_blank_rows_extra_columns_and_duplicate_headers(self) -> None:
        upload = _make_xlsx_upload(
            "messy_blank_rows.xlsx",
            [
                [None, None, None, None],
                ["Topic", "Question", None, "Topic", "Extra"],
                [None, None, None, None, None],
                ["Sliding Window", "Minimum Size Subarray Sum", "hint", "Medium", "ignore"],
                ["Arrays", "Two Sum", "", "Easy", ""],
            ],
        )
        preview = asyncio.run(preview_sheet(file=upload, _=self.user))
        self.assertEqual(preview.headers, ["Topic", "Question", "Column 3", "Topic (2)", "Extra"])
        self.assertEqual(preview.total_rows, 2)

        upload.file.seek(0)
        imported = asyncio.run(
            import_sheet(
                file=upload,
                question_col="Question",
                topic_col="Topic",
                link_col=None,
                title="Messy Sheet",
                db=self.db,
                current_user=self.user,
            )
        )
        self.assertEqual(len(imported.rows), 2)
        self.assertEqual(imported.rows[0].question, "Minimum Size Subarray Sum")

    def test_tricky_2_duplicate_questions_missing_links_and_no_topic_col(self) -> None:
        csv_data = (
            "Question,Link\n"
            "Two Sum,\n"
            "Two Sum,https://leetcode.com/problems/two-sum/\n"
            "Valid Parentheses,\n"
        ).encode("utf-8")
        upload = UploadFile(filename="dupes_no_topic.csv", file=io.BytesIO(csv_data))

        imported = asyncio.run(
            import_sheet(
                file=upload,
                question_col="Question",
                topic_col=None,
                link_col="Link",
                title=None,
                db=self.db,
                current_user=self.user,
            )
        )
        self.assertEqual(len(imported.rows), 3)
        self.assertTrue(all(r.topic == "General" for r in imported.rows))
        self.assertEqual(imported.rows[0].link, "")

        # Update note on the first duplicate without affecting the second duplicate
        updated = update_sheet_row(
            row_id=imported.rows[0].id,
            payload=SheetRowUpdateRequest(status="attempted", notes="First copy note"),
            db=self.db,
            current_user=self.user,
        )
        self.assertEqual(updated.notes, "First copy note")
        self.assertEqual(imported.rows[1].notes, "")

    def test_tricky_3_csv_bom_semicolon_delimiter_and_multiline_cell(self) -> None:
        csv_data = (
            '\ufeffTopic;Question;Link\n'
            'Sliding Window;"Minimum Size\nSubarray Sum";https://leetcode.com/problems/minimum-size-subarray-sum/\n'
            'Arrays;Two Sum;https://leetcode.com/problems/two-sum/\n'
        ).encode("utf-8")
        upload = UploadFile(filename="excel_semicolon.csv", file=io.BytesIO(csv_data))

        preview = asyncio.run(preview_sheet(file=upload, _=self.user))
        self.assertEqual(preview.headers, ["Topic", "Question", "Link"])
        self.assertEqual(preview.preview_rows[0][1], "Minimum Size Subarray Sum")

    def test_tricky_4_header_only_and_blank_question_cells(self) -> None:
        csv_data = "Topic,Question,Link\nArrays,,https://example.com\n".encode("utf-8")
        upload = UploadFile(filename="no_questions.csv", file=io.BytesIO(csv_data))

        preview = asyncio.run(preview_sheet(file=upload, _=self.user))
        self.assertEqual(preview.total_rows, 1)

        upload.file.seek(0)
        with self.assertRaises(HTTPException) as ctx:
            asyncio.run(
                import_sheet(
                    file=upload,
                    question_col="Question",
                    topic_col="Topic",
                    link_col="Link",
                    title=None,
                    db=self.db,
                    current_user=self.user,
                )
            )
        self.assertEqual(ctx.exception.status_code, 400)

    def test_tricky_5_oversized_strings_truncated_and_corrupt_rejected(self) -> None:
        long_q = "Q" * 700
        long_link = "https://example.com/" + ("a" * 1200)
        csv_data = f"Question,Link\n{long_q},{long_link}\n".encode("utf-8")
        upload = UploadFile(filename="long_strings.csv", file=io.BytesIO(csv_data))

        imported = asyncio.run(
            import_sheet(
                file=upload,
                question_col="Question",
                topic_col=None,
                link_col="Link",
                title=None,
                db=self.db,
                current_user=self.user,
            )
        )
        self.assertEqual(len(imported.rows[0].question), 500)
        self.assertEqual(len(imported.rows[0].link), 1000)

        corrupt = UploadFile(filename="corrupt.xlsx", file=io.BytesIO(b"corrupt-bytes"))
        with self.assertRaises(HTTPException) as ctx:
            asyncio.run(preview_sheet(file=corrupt, _=self.user))
        self.assertEqual(ctx.exception.status_code, 400)


if __name__ == "__main__":
    unittest.main()
