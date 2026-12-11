from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError

from app.config import settings
from app.db import check_db_connection
from app.routes.sheets import router as sheets_router

app = FastAPI(title="NextCode API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(sheets_router)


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
