from fastapi import APIRouter, HTTPException

from app.schemas import (
    ExecutionRunRequest,
    ExecutionRunResponse,
    LanguagesStatusResponse,
)
from app.services.judge0_client import (
    Judge0ExecutionError,
    Judge0UnavailableError,
    execute_on_judge0,
    fetch_runner_languages,
)

router = APIRouter(prefix="/execute", tags=["execution"])


@router.get("/languages", response_model=LanguagesStatusResponse)
def get_runner_languages() -> LanguagesStatusResponse:
    """Verify live language availability on the separate Judge0 runner."""
    return fetch_runner_languages()


@router.post("/run", response_model=ExecutionRunResponse)
def run_code(payload: ExecutionRunRequest) -> ExecutionRunResponse:
    """Execute user code in the separate Judge0 sandbox (never inside the API process)."""
    try:
        return execute_on_judge0(
            language=payload.language,
            source_code=payload.source_code,
            stdin=payload.stdin,
        )
    except Judge0UnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Judge0ExecutionError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
