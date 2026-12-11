from fastapi import APIRouter, File, HTTPException, UploadFile

from app.schemas import SheetPreviewResponse
from app.services.sheet_parser import MAX_SHEET_BYTES, SheetParseError, parse_sheet_bytes

router = APIRouter(prefix="/sheets", tags=["sheets"])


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
