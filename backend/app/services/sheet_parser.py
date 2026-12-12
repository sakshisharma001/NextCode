import csv
import io
from dataclasses import dataclass
from pathlib import Path
from typing import Sequence
from zipfile import BadZipFile

import openpyxl
from openpyxl.utils.exceptions import InvalidFileException

from app.schemas import SuggestedMapping

MAX_SHEET_BYTES = 5 * 1024 * 1024  # 5 MB upload cap for local responsiveness
PREVIEW_ROW_LIMIT = 5
ALLOWED_EXTENSIONS = {".xlsx", ".csv"}


class SheetParseError(ValueError):
    """Raised when an uploaded sheet cannot be validated or parsed."""


@dataclass(frozen=True)
class ParsedSheet:
    """Normalized tabular representation of an uploaded practice sheet."""

    filename: str
    file_type: str
    headers: list[str]
    rows: list[list[str]]
    preview_rows: list[list[str]]
    total_rows: int
    suggested_mapping: SuggestedMapping


def _stringify_cell(value: object) -> str:
    if value is None:
        return ""
    # Collapse accidental newlines/tabs inside cells from Excel Alt+Enter formatting.
    return " ".join(str(value).split())


def _is_blank_row(row: Sequence[str]) -> bool:
    return all(cell == "" for cell in row)


def _deduplicate_headers(raw_headers: Sequence[str], target_width: int) -> list[str]:
    """Ensure every header is non-empty and unique across the entire sheet."""
    seen: set[str] = set()
    headers: list[str] = []

    for idx in range(target_width):
        base = raw_headers[idx] if idx < len(raw_headers) and raw_headers[idx] else f"Column {idx + 1}"
        candidate = base
        suffix = 2
        while candidate in seen:
            candidate = f"{base} ({suffix})"
            suffix += 1
        seen.add(candidate)
        headers.append(candidate)

    return headers


def _find_matching_header(
    headers: Sequence[str],
    keywords: Sequence[str],
    exclude_keywords: Sequence[str] = (),
) -> str | None:
    for header in headers:
        lowered = header.lower()
        if any(bad in lowered for bad in exclude_keywords):
            continue
        if any(keyword in lowered for keyword in keywords):
            return header
    return None


def _suggest_mapping(headers: Sequence[str]) -> SuggestedMapping:
    return SuggestedMapping(
        question=_find_matching_header(
            headers,
            keywords=("question", "problem", "title", "name"),
            exclude_keywords=("link", "url", "href"),
        ),
        topic=_find_matching_header(
            headers,
            keywords=("topic", "category", "pattern", "module", "tag"),
        ),
        link=_find_matching_header(
            headers,
            keywords=("link", "url", "href"),
        ),
    )


def _read_csv_rows(content: bytes) -> list[list[str]]:
    text: str | None = None
    for encoding in ("utf-8-sig", "cp1252", "latin-1"):
        try:
            text = content.decode(encoding)
            break
        except UnicodeDecodeError:
            continue

    if text is None:
        raise SheetParseError("Could not decode CSV text using UTF-8 or Windows-1252.")

    delimiter = ","
    sample = text[:4096]
    if sample.strip():
        try:
            dialect = csv.Sniffer().sniff(sample, delimiters=",;\t")
            delimiter = dialect.delimiter
        except csv.Error:
            delimiter = ","

    reader = csv.reader(io.StringIO(text, newline=""), delimiter=delimiter)
    return [[_stringify_cell(cell) for cell in row] for row in reader]


def _read_xlsx_rows(content: bytes) -> list[list[str]]:
    try:
        workbook = openpyxl.load_workbook(
            io.BytesIO(content),
            read_only=True,
            data_only=True,
        )
    except (InvalidFileException, BadZipFile, OSError, ValueError, KeyError) as exc:
        raise SheetParseError("Invalid or corrupted .xlsx workbook.") from exc

    try:
        sheet = workbook.active
        if sheet is None:
            raise SheetParseError("Workbook does not contain an active worksheet.")
        return [
            [_stringify_cell(cell) for cell in row]
            for row in sheet.iter_rows(values_only=True)
        ]
    finally:
        workbook.close()


def _trim_trailing_empty_cells(row: list[str]) -> list[str]:
    end = len(row)
    while end > 0 and row[end - 1] == "":
        end -= 1
    return row[:end]


def parse_sheet_bytes(filename: str, content: bytes) -> ParsedSheet:
    """Validate and parse an uploaded .xlsx or .csv file into normalized rows."""
    safe_name = Path(filename or "").name
    extension = Path(safe_name).suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise SheetParseError("Unsupported file type. Please upload an .xlsx or .csv file.")

    if not content:
        raise SheetParseError("Uploaded file is empty.")
    if len(content) > MAX_SHEET_BYTES:
        raise SheetParseError("File exceeds the 5 MB limit.")

    raw_rows = _read_csv_rows(content) if extension == ".csv" else _read_xlsx_rows(content)

    # Trim trailing blank cells added by Excel formatting while keeping internal empty cells aligned.
    non_empty_rows = [
        _trim_trailing_empty_cells(row)
        for row in raw_rows
        if not _is_blank_row(row)
    ]

    if not non_empty_rows:
        raise SheetParseError("Uploaded sheet has no readable rows.")

    header_row = non_empty_rows[0]
    data_rows_raw = non_empty_rows[1:]
    max_width = max([len(header_row), *(len(row) for row in data_rows_raw)])
    if max_width == 0:
        raise SheetParseError("Uploaded sheet header row is empty.")

    headers = _deduplicate_headers(header_row, max_width)
    normalized_rows = [
        row + [""] * (max_width - len(row))
        for row in data_rows_raw
    ]

    return ParsedSheet(
        filename=safe_name,
        file_type=extension.lstrip("."),
        headers=headers,
        rows=normalized_rows,
        preview_rows=normalized_rows[:PREVIEW_ROW_LIMIT],
        total_rows=len(normalized_rows),
        suggested_mapping=_suggest_mapping(headers),
    )
