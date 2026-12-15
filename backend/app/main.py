from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError

from app.config import settings
from app.db import check_db_connection, init_db
from app.routes.auth import router as auth_router
from app.routes.execution import router as execution_router
from app.routes.learning import router as learning_router
from app.routes.problems import router as problems_router
from app.routes.sheets import router as sheets_router


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Initialize tables on startup when the database is reachable."""
    try:
        init_db()
    except SQLAlchemyError:
        # Allow API startup even if PostgreSQL is offline; /health reports status.
        pass
    yield


app = FastAPI(title="NextCode API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(sheets_router)
app.include_router(problems_router)
app.include_router(execution_router)
app.include_router(learning_router)


@app.get("/health")
def health_check() -> JSONResponse:
    """Verify API availability and live PostgreSQL database connectivity."""
    try:
        check_db_connection()
        return JSONResponse(
            status_code=200,
            content={"status": "ok", "database": "connected"},
        )
    except SQLAlchemyError as exc:
        return JSONResponse(
            status_code=503,
            content={
                "status": "degraded",
                "database": "disconnected",
                "detail": str(exc.__cause__ or exc),
            },
        )
