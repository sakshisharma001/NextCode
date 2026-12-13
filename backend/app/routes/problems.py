from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.data.problem_bank import get_problem
from app.db import get_db
from app.models import CodeDraft
from app.schemas import (
    DraftResponse,
    DraftSaveRequest,
    ProblemDetailResponse,
    ProblemExampleResponse,
    SupportedLanguage,
)

router = APIRouter(prefix="/problems", tags=["problems"])


@router.get("/{slug}", response_model=ProblemDetailResponse)
def get_problem_detail(slug: str, db: Session = Depends(get_db)) -> ProblemDetailResponse:
    """Return verified problem details, 4-language starter code, and saved drafts."""
    problem = get_problem(slug)
    if problem is None:
        raise HTTPException(status_code=404, detail="Problem not found in verified bank.")

    saved_drafts: dict[SupportedLanguage, str] = dict(problem.starter_code)
    try:
        rows = db.scalars(select(CodeDraft).where(CodeDraft.problem_slug == slug)).all()
        for row in rows:
            if row.language in saved_drafts:
                saved_drafts[row.language] = row.code  # type: ignore[index]
    except SQLAlchemyError:
        # Still serve problem + starter code even if PostgreSQL is offline.
        pass

    sample_stdin = problem.test_cases[0].stdin if problem.test_cases else ""
    return ProblemDetailResponse(
        slug=problem.slug,
        title=problem.title,
        difficulty=problem.difficulty,
        topic=problem.topic,
        statement=problem.statement,
        constraints=list(problem.constraints),
        examples=[ProblemExampleResponse(**ex) for ex in problem.examples],
        starter_code=problem.starter_code,
        drafts=saved_drafts,
        sample_stdin=sample_stdin,
    )


@router.put("/{slug}/drafts/{language}", response_model=DraftResponse)
def save_code_draft(
    slug: str,
    language: SupportedLanguage,
    payload: DraftSaveRequest,
    db: Session = Depends(get_db),
) -> DraftResponse:
    """Persist per-problem, per-language editor code draft in PostgreSQL."""
    if get_problem(slug) is None:
        raise HTTPException(status_code=404, detail="Problem not found in verified bank.")

    try:
        draft = db.scalar(
            select(CodeDraft).where(
                CodeDraft.problem_slug == slug,
                CodeDraft.language == language,
            )
        )
        if draft is None:
            draft = CodeDraft(problem_slug=slug, language=language, code=payload.code)
            db.add(draft)
        else:
            draft.code = payload.code

        db.commit()
        db.refresh(draft)
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=503,
            detail="Database is unavailable. Please ensure PostgreSQL is running.",
        ) from exc

    return DraftResponse(
        problem_slug=draft.problem_slug,
        language=language,
        code=draft.code,
        updated_at=draft.updated_at,
    )
