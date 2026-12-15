from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, selectinload

from app.db import get_db
from app.models import Sheet, SheetRow
from app.schemas import (
    SheetDetailResponse,
    SheetPreviewResponse,
    SheetRowResponse,
    SheetRowUpdateRequest,
    SheetSummaryResponse,
)
from app.services.problem_matcher import match_problem_slug
from app.services.sheet_parser import MAX_SHEET_BYTES, SheetParseError, parse_sheet_bytes

router = APIRouter(prefix="/sheets", tags=["sheets"])


def _serialize_row(row: SheetRow) -> SheetRowResponse:
    item = SheetRowResponse.model_validate(row)
    item.matched_problem_slug = match_problem_slug(row.question, row.link)
    return item


def _serialize_sheet(sheet: Sheet) -> SheetDetailResponse:
    return SheetDetailResponse(
        id=sheet.id,
        title=sheet.title,
        filename=sheet.filename,
        file_type=sheet.file_type,
        question_col=sheet.question_col,
        topic_col=sheet.topic_col,
        link_col=sheet.link_col,
        created_at=sheet.created_at,
        rows=[_serialize_row(r) for r in sheet.rows],
    )


DEMO_SHEET_PATH = Path(__file__).resolve().parents[3] / "sample_sheets" / "placement_sheet_sample.csv"


def _raise_db_unavailable(exc: SQLAlchemyError) -> None:
    raise HTTPException(
        status_code=503,
        detail="Database is unavailable. Please ensure PostgreSQL is running.",
    ) from exc


def _resolve_col_index(headers: list[str], col_name: str | None, field_label: str) -> int | None:
    if not col_name:
        return None
    try:
        return headers.index(col_name)
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=f"Mapped {field_label} column '{col_name}' was not found in sheet headers.",
        ) from exc


@router.post("/preview", response_model=SheetPreviewResponse)
async def preview_sheet(file: UploadFile = File(...)) -> SheetPreviewResponse:
    """Parse an uploaded .xlsx or .csv file and return headers + first 5 rows."""
    content = await file.read(MAX_SHEET_BYTES + 1)
    if len(content) > MAX_SHEET_BYTES:
        raise HTTPException(status_code=400, detail="File exceeds the 5 MB limit.")

    try:
        parsed = parse_sheet_bytes(file.filename or "", content)
    except SheetParseError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return SheetPreviewResponse(
        filename=parsed.filename,
        file_type=parsed.file_type,
        total_rows=parsed.total_rows,
        headers=parsed.headers,
        preview_rows=parsed.preview_rows,
        suggested_mapping=parsed.suggested_mapping,
    )


@router.post("/import", response_model=SheetDetailResponse, status_code=201)
async def import_sheet(
    file: UploadFile = File(...),
    question_col: str = Form(...),
    topic_col: str | None = Form(default=None),
    link_col: str | None = Form(default=None),
    title: str | None = Form(default=None),
    db: Session = Depends(get_db),
) -> SheetDetailResponse:
    """Persist an uploaded sheet with mapped columns while preserving original row order."""
    content = await file.read(MAX_SHEET_BYTES + 1)
    if len(content) > MAX_SHEET_BYTES:
        raise HTTPException(status_code=400, detail="File exceeds the 5 MB limit.")

    try:
        parsed = parse_sheet_bytes(file.filename or "", content)
    except SheetParseError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    q_idx = _resolve_col_index(parsed.headers, question_col, "Question")
    assert q_idx is not None
    t_idx = _resolve_col_index(parsed.headers, topic_col, "Topic")
    l_idx = _resolve_col_index(parsed.headers, link_col, "Problem Link")

    row_models: list[SheetRow] = []
    for raw_row in parsed.rows:
        question_text = raw_row[q_idx].strip()
        if not question_text:
            continue
        topic_text = raw_row[t_idx].strip() if t_idx is not None else ""
        link_text = raw_row[l_idx].strip() if l_idx is not None else ""

        row_models.append(
            SheetRow(
                row_order=len(row_models),
                question=question_text[:500],
                topic=(topic_text or "General")[:255],
                link=link_text[:1000],
                status="todo",
                notes="",
            )
        )

    if not row_models:
        raise HTTPException(
            status_code=400,
            detail="No non-empty question rows found under the selected Question column.",
        )

    clean_title = (title or "").strip() or Path(parsed.filename).stem or "Practice Sheet"
    sheet = Sheet(
        title=clean_title[:255],
        filename=parsed.filename[:255],
        file_type=parsed.file_type,
        question_col=question_col,
        topic_col=topic_col or None,
        link_col=link_col or None,
        rows=row_models,
    )

    try:
        db.add(sheet)
        db.commit()
        db.refresh(sheet)
    except SQLAlchemyError as exc:
        db.rollback()
        _raise_db_unavailable(exc)

    return _serialize_sheet(sheet)


@router.post("/demo-import", response_model=SheetDetailResponse, status_code=201)
def import_demo_sheet(db: Session = Depends(get_db)) -> SheetDetailResponse:
    """Import the bundled placement_sheet_sample.csv in one click for live demos."""
    if not DEMO_SHEET_PATH.is_file():
        raise HTTPException(status_code=404, detail="Demo sample sheet not found on server.")

    content = DEMO_SHEET_PATH.read_bytes()
    try:
        parsed = parse_sheet_bytes(DEMO_SHEET_PATH.name, content)
    except SheetParseError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    q_idx = _resolve_col_index(parsed.headers, "Question", "Question")
    assert q_idx is not None
    t_idx = _resolve_col_index(parsed.headers, "Topic", "Topic")
    l_idx = _resolve_col_index(parsed.headers, "Problem Link", "Problem Link")

    row_models: list[SheetRow] = []
    for raw_row in parsed.rows:
        question_text = raw_row[q_idx].strip()
        if not question_text:
            continue
        topic_text = raw_row[t_idx].strip() if t_idx is not None else ""
        link_text = raw_row[l_idx].strip() if l_idx is not None else ""
        row_models.append(
            SheetRow(
                row_order=len(row_models),
                question=question_text[:500],
                topic=(topic_text or "General")[:255],
                link=link_text[:1000],
                status="todo",
                notes="",
            )
        )

    sheet = Sheet(
        title="Placement Prep Demo Sheet",
        filename=parsed.filename,
        file_type=parsed.file_type,
        question_col="Question",
        topic_col="Topic",
        link_col="Problem Link",
        rows=row_models,
    )

    try:
        db.add(sheet)
        db.commit()
        db.refresh(sheet)
    except SQLAlchemyError as exc:
        db.rollback()
        _raise_db_unavailable(exc)

    return _serialize_sheet(sheet)


@router.get("", response_model=list[SheetSummaryResponse])
def list_sheets(db: Session = Depends(get_db)) -> list[SheetSummaryResponse]:
    """Return saved practice sheets ordered newest first."""
    try:
        sheets = db.scalars(
            select(Sheet).options(selectinload(Sheet.rows)).order_by(Sheet.created_at.desc(), Sheet.id.desc())
        ).all()
    except SQLAlchemyError as exc:
        _raise_db_unavailable(exc)

    return [
        SheetSummaryResponse(
            id=s.id,
            title=s.title,
            filename=s.filename,
            file_type=s.file_type,
            total_rows=len(s.rows),
            solved_count=sum(1 for r in s.rows if r.status == "solved"),
            created_at=s.created_at,
        )
        for s in sheets
    ]


@router.get("/{sheet_id}", response_model=SheetDetailResponse)
def get_sheet(sheet_id: int, db: Session = Depends(get_db)) -> SheetDetailResponse:
    """Fetch a single saved sheet with all rows in original sheet order."""
    try:
        sheet = db.scalar(
            select(Sheet).options(selectinload(Sheet.rows)).where(Sheet.id == sheet_id)
        )
    except SQLAlchemyError as exc:
        _raise_db_unavailable(exc)

    if sheet is None:
        raise HTTPException(status_code=404, detail="Sheet not found.")
    return _serialize_sheet(sheet)


@router.patch("/rows/{row_id}", response_model=SheetRowResponse)
def update_sheet_row(
    row_id: int,
    payload: SheetRowUpdateRequest,
    db: Session = Depends(get_db),
) -> SheetRowResponse:
    """Update status and/or notes for a single question row."""
    if payload.status is None and payload.notes is None:
        raise HTTPException(status_code=400, detail="Provide status or notes to update.")

    try:
        row = db.get(SheetRow, row_id)
        if row is None:
            raise HTTPException(status_code=404, detail="Sheet row not found.")

        if payload.status is not None:
            row.status = payload.status
        if payload.notes is not None:
            row.notes = payload.notes

        db.commit()
        db.refresh(row)
    except SQLAlchemyError as exc:
        db.rollback()
        _raise_db_unavailable(exc)

    return _serialize_row(row)
