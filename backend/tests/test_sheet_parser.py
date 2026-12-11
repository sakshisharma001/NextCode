import io
import unittest

import openpyxl

from app.services.sheet_parser import SheetParseError, parse_sheet_bytes


def _make_xlsx_bytes(rows: list[list[object]]) -> bytes:
    wb = openpyxl.Workbook()
    ws = wb.active
    for row in rows:
        ws.append(row)
    buf = io.BytesIO()
    wb.save(buf)
    wb.close()
    return buf.getvalue()


class SheetParserTests(unittest.TestCase):
    def test_csv_with_utf8_bom_and_preview_limit(self) -> None:
        csv_text = (
            "\ufeffTopic,Question,Problem Link\n"
            "Sliding Window,Minimum Size Subarray Sum,https://leetcode.com/problems/minimum-size-subarray-sum/\n"
            "Arrays,Two Sum,https://leetcode.com/problems/two-sum/\n"
            "Stack,Valid Parentheses,https://leetcode.com/problems/valid-parentheses/\n"
            "Trees,Maximum Depth of Binary Tree,https://leetcode.com/problems/maximum-depth-of-binary-tree/\n"
            "Graphs,Number of Islands,https://leetcode.com/problems/number-of-islands/\n"
            "DP,Climbing Stairs,https://leetcode.com/problems/climbing-stairs/\n"
        )
        parsed = parse_sheet_bytes("practice.csv", csv_text.encode("utf-8"))

        self.assertEqual(parsed.file_type, "csv")
        self.assertEqual(parsed.headers, ["Topic", "Question", "Problem Link"])
        self.assertEqual(parsed.total_rows, 6)
        self.assertEqual(len(parsed.preview_rows), 5)
        self.assertEqual(parsed.suggested_mapping.question, "Question")
        self.assertEqual(parsed.suggested_mapping.topic, "Topic")
        self.assertEqual(parsed.suggested_mapping.link, "Problem Link")

    def test_xlsx_parses_headers_skips_blank_rows_and_dedupes_headers(self) -> None:
        xlsx = _make_xlsx_bytes([
            ["Topic", "Problem Name", None, "Topic"],
            [None, None, None, None],
            ["Sliding Window", "Minimum Size Subarray Sum", "https://leetcode.com/problems/minimum-size-subarray-sum/", "Medium"],
            ["Arrays", "Best Time to Buy and Sell Stock", "", "Easy"],
        ])
        parsed = parse_sheet_bytes("striver.xlsx", xlsx)

        self.assertEqual(parsed.file_type, "xlsx")
        self.assertEqual(parsed.headers, ["Topic", "Problem Name", "Column 3", "Topic (2)"])
        self.assertEqual(parsed.total_rows, 2)
        self.assertEqual(len(parsed.preview_rows), 2)
        self.assertEqual(parsed.preview_rows[0][1], "Minimum Size Subarray Sum")
        self.assertEqual(parsed.suggested_mapping.question, "Problem Name")
        self.assertEqual(parsed.suggested_mapping.topic, "Topic")

    def test_rejects_unsupported_extension(self) -> None:
        with self.assertRaises(SheetParseError):
            parse_sheet_bytes("notes.txt", b"hello")

    def test_rejects_corrupt_xlsx(self) -> None:
        with self.assertRaises(SheetParseError):
            parse_sheet_bytes("broken.xlsx", b"not-a-real-zip-file")

    def test_rejects_empty_file(self) -> None:
        with self.assertRaises(SheetParseError):
            parse_sheet_bytes("empty.csv", b"   \n  \n")


if __name__ == "__main__":
    unittest.main()
