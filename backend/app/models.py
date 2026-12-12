from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    """Base class for all SQLAlchemy ORM models."""


class Sheet(Base):
    """Represents an uploaded and column-mapped practice sheet."""

    __tablename__ = "sheets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    file_type: Mapped[str] = mapped_column(String(16), nullable=False)
    question_col: Mapped[str] = mapped_column(String(255), nullable=False)
    topic_col: Mapped[str | None] = mapped_column(String(255), nullable=True)
    link_col: Mapped[str | None] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utc_now, nullable=False
    )

    rows: Mapped[list["SheetRow"]] = relationship(
        back_populates="sheet",
        cascade="all, delete-orphan",
        order_by="SheetRow.row_order",
    )


class SheetRow(Base):
    """Represents a single question row inside a mapped practice sheet."""

    __tablename__ = "sheet_rows"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    sheet_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("sheets.id", ondelete="CASCADE"), nullable=False, index=True
    )
    row_order: Mapped[int] = mapped_column(Integer, nullable=False)
    question: Mapped[str] = mapped_column(String(500), nullable=False)
    topic: Mapped[str] = mapped_column(String(255), default="General", nullable=False)
    link: Mapped[str] = mapped_column(String(1000), default="", nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="todo", nullable=False)
    notes: Mapped[str] = mapped_column(Text, default="", nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utc_now, onupdate=_utc_now, nullable=False
    )

    sheet: Mapped["Sheet"] = relationship(back_populates="rows")
