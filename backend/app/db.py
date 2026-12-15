from collections.abc import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker

from app.config import settings
from app.models import Base

engine = create_engine(settings.database_url, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def init_db() -> None:
    """Create missing tables and idempotently sync additive columns on PostgreSQL."""
    Base.metadata.create_all(bind=engine)
    if engine.dialect.name == "postgresql":
        with engine.begin() as conn:
            for table in ("sheets", "code_drafts", "submissions", "twist_attempts"):
                conn.execute(
                    text(
                        f"ALTER TABLE {table} "
                        f"ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE CASCADE"
                    )
                )
            conn.execute(
                text(
                    "ALTER TABLE sheets "
                    "ADD COLUMN IF NOT EXISTS is_assigned BOOLEAN NOT NULL DEFAULT FALSE"
                )
            )
            for col_sql in (
                "ADD COLUMN IF NOT EXISTS phone VARCHAR(32) NOT NULL DEFAULT ''",
                "ADD COLUMN IF NOT EXISTS phone_verified BOOLEAN NOT NULL DEFAULT FALSE",
                "ADD COLUMN IF NOT EXISTS avatar_url TEXT NOT NULL DEFAULT ''",
                "ADD COLUMN IF NOT EXISTS auth_provider VARCHAR(32) NOT NULL DEFAULT 'email'",
                "ADD COLUMN IF NOT EXISTS login_count INTEGER NOT NULL DEFAULT 0",
                "ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ",
            ):
                conn.execute(text(f"ALTER TABLE users {col_sql}"))
            conn.execute(
                text("ALTER TABLE code_drafts DROP CONSTRAINT IF EXISTS uq_draft_problem_lang")
            )


def get_db() -> Generator[Session, None, None]:
    """Yield a scoped SQLAlchemy session per HTTP request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def check_db_connection() -> None:
    """Execute a lightweight SELECT 1 query to verify PostgreSQL connectivity."""
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
