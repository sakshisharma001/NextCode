from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

RowStatus = Literal["todo", "attempted", "solved"]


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


class SheetRowResponse(BaseModel):
    """Serialized question row inside a persisted practice sheet."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    sheet_id: int
    row_order: int
    question: str
    topic: str
    link: str
    status: RowStatus
    notes: str
    updated_at: datetime


class SheetSummaryResponse(BaseModel):
    """Summary metadata for a saved practice sheet."""

    id: int
    title: str
    filename: str
    file_type: str
    total_rows: int
    solved_count: int
    created_at: datetime


class SheetDetailResponse(BaseModel):
    """Full persisted sheet with column mapping and ordered rows."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    filename: str
    file_type: str
    question_col: str
    topic_col: str | None
    link_col: str | None
    created_at: datetime
    rows: list[SheetRowResponse]


class SheetRowUpdateRequest(BaseModel):
    """Payload to update progress status and/or notes for a single row."""

    status: RowStatus | None = None
    notes: str | None = Field(default=None, max_length=5000)
