from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.data.problem_bank import get_problem
from app.db import get_db
from app.models import Sheet, SheetRow, Submission, TwistAttempt, User
from app.schemas import (
    ExecutionRunRequest,
    ExecutionRunResponse,
    ExecutionSubmitRequest,
    LanguagesStatusResponse,
    SubmissionResponse,
    SupportedLanguage,
)
from app.services.auth_service import get_current_user
from app.services.code_wrappers import WrapperError, wrap_user_code
from app.services.judge0_client import (
    Judge0ExecutionError,
    Judge0UnavailableError,
    execute_on_judge0,
    fetch_runner_languages,
)
from app.services.problem_matcher import match_problem_slug

router = APIRouter(prefix="/execute", tags=["execution"])


def _normalize_verdict(status_id: int, status_description: str) -> str:
    if status_id == 6:
        return "Compilation Error"
    if status_id == 5:
        return "Time Limit Exceeded"
    if status_id >= 7:
        return "Runtime Error"
    return status_description or "Execution Error"


@router.get("/languages", response_model=LanguagesStatusResponse)
def get_runner_languages() -> LanguagesStatusResponse:
    """Verify live language availability on the separate Judge0 runner."""
    return fetch_runner_languages()


@router.post("/run", response_model=ExecutionRunResponse)
def run_code(
    payload: ExecutionRunRequest,
    _: User = Depends(get_current_user),
) -> ExecutionRunResponse:
    """Execute user code in the separate Judge0 sandbox (never inside the API process)."""
    code_to_run = payload.source_code
    if payload.problem_slug:
        try:
            code_to_run = wrap_user_code(payload.problem_slug, payload.language, payload.source_code)
        except WrapperError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc

    try:
        return execute_on_judge0(
            language=payload.language,
            source_code=code_to_run,
            stdin=payload.stdin,
        )
    except Judge0UnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Judge0ExecutionError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/submit", response_model=SubmissionResponse)
def submit_code(
    payload: ExecutionSubmitRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> SubmissionResponse:
    """Grade user code across all verified test cases on Judge0 and record submission."""
    problem = get_problem(payload.problem_slug)
    if problem is None:
        raise HTTPException(status_code=404, detail="Problem not found in verified bank.")

    try:
        wrapped_code = wrap_user_code(payload.problem_slug, payload.language, payload.source_code)
    except WrapperError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    total_count = len(problem.test_cases)
    passed_count = 0
    verdict = "Accepted"
    failing_input = ""
    expected_output = ""
    actual_output = ""
    error_output = ""

    try:
        workers = max(1, min(6, len(problem.test_cases)))
        with ThreadPoolExecutor(max_workers=workers) as executor:
            results = list(
                executor.map(
                    lambda tc: execute_on_judge0(
                        language=payload.language,
                        source_code=wrapped_code,
                        stdin=tc.stdin,
                    ),
                    problem.test_cases,
                )
            )
    except Judge0UnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Judge0ExecutionError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    for tc, result in zip(problem.test_cases, results):
        if result.status_id != 3:
            verdict = _normalize_verdict(result.status_id, result.status_description)
            failing_input = tc.display_input
            expected_output = tc.expected_output
            actual_output = result.stdout.strip()
            error_output = (result.compile_output or result.stderr or result.status_description).strip()
            break

        actual = result.stdout.strip()
        expected = tc.expected_output.strip()
        if actual != expected:
            verdict = "Wrong Answer"
            failing_input = tc.display_input
            expected_output = expected
            actual_output = actual
            break

        passed_count += 1

    now = datetime.now(timezone.utc)
    submission = Submission(
        user_id=current_user.id,
        problem_slug=payload.problem_slug,
        language=payload.language,
        source_code=payload.source_code,
        verdict=verdict,
        passed_count=passed_count,
        total_count=total_count,
        failing_input=failing_input,
        expected_output=expected_output,
        actual_output=actual_output,
        error_output=error_output,
        created_at=now,
    )

    saved_to_db = True
    try:
        db.add(submission)
        if verdict == "Accepted":
            attempt = db.scalar(
                select(TwistAttempt).where(
                    TwistAttempt.user_id == current_user.id,
                    TwistAttempt.problem_slug == payload.problem_slug,
                )
            )
            if attempt is None:
                db.add(
                    TwistAttempt(
                        user_id=current_user.id,
                        student_name=current_user.name,
                        problem_slug=payload.problem_slug,
                        base_solved=True,
                    )
                )
            else:
                attempt.base_solved = True

        # Auto-sync matching sheet rows for this user's or assigned sheets.
        sheet_rows = db.scalars(
            select(SheetRow)
            .join(Sheet, SheetRow.sheet_id == Sheet.id)
            .where(
                or_(
                    Sheet.user_id == current_user.id,
                    Sheet.is_assigned.is_(True),
                    Sheet.user_id.is_(None),
                )
            )
        ).all()
        for s_row in sheet_rows:
            if match_problem_slug(s_row.question, s_row.link) == payload.problem_slug:
                if verdict == "Accepted":
                    s_row.status = "solved"
                elif s_row.status == "todo":
                    s_row.status = "attempted"

        db.commit()
        db.refresh(submission)
    except SQLAlchemyError:
        db.rollback()
        saved_to_db = False

    return SubmissionResponse(
        id=submission.id if saved_to_db else None,
        problem_slug=payload.problem_slug,
        language=payload.language,
        verdict=verdict,
        passed_count=passed_count,
        total_count=total_count,
        failing_input=failing_input,
        expected_output=expected_output,
        actual_output=actual_output,
        error_output=error_output,
        saved_to_db=saved_to_db,
        created_at=submission.created_at,
    )


@router.get("/submissions/{problem_slug}", response_model=list[SubmissionResponse])
def list_submissions(
    problem_slug: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[SubmissionResponse]:
    """Return recent submissions for the authenticated user on a verified problem."""
    try:
        rows = db.scalars(
            select(Submission)
            .where(
                Submission.problem_slug == problem_slug,
                Submission.user_id == current_user.id,
            )
            .order_by(Submission.created_at.desc(), Submission.id.desc())
            .limit(20)
        ).all()
    except SQLAlchemyError:
        return []

    return [
        SubmissionResponse(
            id=row.id,
            problem_slug=row.problem_slug,
            language=row.language,  # type: ignore[arg-type]
            verdict=row.verdict,
            passed_count=row.passed_count,
            total_count=row.total_count,
            failing_input=row.failing_input,
            expected_output=row.expected_output,
            actual_output=row.actual_output,
            error_output=row.error_output,
            saved_to_db=True,
            created_at=row.created_at,
        )
        for row in rows
    ]
