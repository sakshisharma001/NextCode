from pydantic import BaseModel


class SuggestedMapping(BaseModel):
    """Best-effort column suggestions inferred from sheet headers."""

    question: str | None = None
    topic: str | None = None
    link: str | None = None


class SheetPreviewResponse(BaseModel):
    """Response returned after parsing an uploaded Excel or CSV sheet."""

    filename: str
    file_type: str
    total_rows: int
    headers: list[str]
    preview_rows: list[list[str]]
    suggested_mapping: SuggestedMapping
