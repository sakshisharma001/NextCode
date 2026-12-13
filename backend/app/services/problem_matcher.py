import re
from urllib.parse import urlparse

from app.data.problem_bank import PROBLEM_BANK


def _normalize_text(value: str) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", " ", value.lower()).strip()
    return cleaned


def _extract_problem_slug_from_url(link: str) -> str | None:
    raw = link.strip()
    if not raw:
        return None
    parsed = urlparse(raw)
    parts = [part.lower() for part in parsed.path.split("/") if part]
    if "problems" in parts:
        idx = parts.index("problems")
        if idx + 1 < len(parts):
            return parts[idx + 1]
    return None


def match_problem_slug(question: str, link: str = "") -> str | None:
    """Match a sheet question row to a verified problem bank slug."""
    slug_from_url = _extract_problem_slug_from_url(link)
    if slug_from_url and slug_from_url in PROBLEM_BANK:
        return slug_from_url

    normalized_title = _normalize_text(question)
    if not normalized_title:
        return None

    for slug, problem in PROBLEM_BANK.items():
        if normalized_title == _normalize_text(problem.title):
            return slug
        if any(normalized_title == _normalize_text(alias) for alias in problem.aliases):
            return slug

    return None
