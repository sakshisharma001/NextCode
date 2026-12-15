from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.data.problem_bank import get_problem
from app.db import get_db
from app.models import CodeDraft, User
from app.schemas import (
    ApproachReviewRequest,
    ApproachReviewResponse,
    DraftResponse,
    DraftSaveRequest,
    DryRunRequest,
    DryRunResponse,
    LineDoubtRequest,
    LineDoubtResponse,
    ProblemDetailResponse,
    ProblemExampleResponse,
    SupportedLanguage,
)
from app.services.auth_service import get_current_user
from app.services.feedback_engine import (
    analyze_accepted_submission,
    answer_line_doubt,
    get_dry_run_steps,
)

router = APIRouter(prefix="/problems", tags=["problems"])


@router.get("/{slug}", response_model=ProblemDetailResponse)
def get_problem_detail(
    slug: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProblemDetailResponse:
    """Return verified problem details, 4-language starter code, and user's saved drafts."""
    problem = get_problem(slug)
    if problem is None:
        raise HTTPException(status_code=404, detail="Problem not found in verified bank.")

    saved_drafts: dict[SupportedLanguage, str] = dict(problem.starter_code)
    try:
        rows = db.scalars(
            select(CodeDraft).where(
                CodeDraft.problem_slug == slug,
                CodeDraft.user_id == current_user.id,
            )
        ).all()
        for row in rows:
            if row.language in saved_drafts:
                saved_drafts[row.language] = row.code  # type: ignore[index]
    except SQLAlchemyError:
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
    current_user: User = Depends(get_current_user),
) -> DraftResponse:
    """Persist per-user, per-problem, per-language editor code draft in PostgreSQL."""
    if get_problem(slug) is None:
        raise HTTPException(status_code=404, detail="Problem not found in verified bank.")

    try:
        draft = db.scalar(
            select(CodeDraft).where(
                CodeDraft.user_id == current_user.id,
                CodeDraft.problem_slug == slug,
                CodeDraft.language == language,
            )
        )
        if draft is None:
            draft = CodeDraft(
                user_id=current_user.id,
                problem_slug=slug,
                language=language,
                code=payload.code,
            )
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


@router.post("/{slug}/dry-run", response_model=DryRunResponse)
def get_problem_dry_run(
    slug: str,
    payload: DryRunRequest,
    _: User = Depends(get_current_user),
) -> DryRunResponse:
    """Return curated dry-run trace steps for a failing test case."""
    if get_problem(slug) is None:
        raise HTTPException(status_code=404, detail="Problem not found in verified bank.")
    return DryRunResponse(
        problem_slug=slug,
        steps=get_dry_run_steps(slug, payload.failing_input, payload.ui_lang),
    )


@router.post("/{slug}/doubt", response_model=LineDoubtResponse)
def ask_line_doubt(
    slug: str,
    payload: LineDoubtRequest,
    _: User = Depends(get_current_user),
) -> LineDoubtResponse:
    """Answer a doubt anchored to user-selected code lines in Monaco."""
    if get_problem(slug) is None:
        raise HTTPException(status_code=404, detail="Problem not found in verified bank.")
    return answer_line_doubt(
        problem_slug=slug,
        language=payload.language,
        start_line=payload.start_line,
        end_line=max(payload.start_line, payload.end_line),
        selected_code=payload.selected_code,
        question_text=payload.question_text,
        ui_lang=payload.ui_lang,
    )


@router.post("/{slug}/review", response_model=ApproachReviewResponse)
def review_accepted_code(
    slug: str,
    payload: ApproachReviewRequest,
    _: User = Depends(get_current_user),
) -> ApproachReviewResponse:
    """Analyze an Accepted submission's complexity, trade-offs, and optimal path."""
    if get_problem(slug) is None:
        raise HTTPException(status_code=404, detail="Problem not found in verified bank.")
    return analyze_accepted_submission(
        problem_slug=slug,
        language=payload.language,
        source_code=payload.source_code,
        ui_lang=payload.ui_lang,
    )
