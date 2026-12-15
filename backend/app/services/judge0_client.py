import base64
from dataclasses import dataclass

import httpx

from app.config import settings
from app.schemas import (
    ExecutionRunResponse,
    LanguagesStatusResponse,
    RunnerLanguageInfo,
    SupportedLanguage,
)

TARGET_LANGUAGE_MATCHERS: dict[SupportedLanguage, tuple[str, ...]] = {
    "cpp": ("C++ (GCC", "C++ (Clang", "C++"),
    "java": ("Java (OpenJDK", "Java ("),
    "python": ("Python (3", "Python 3"),
    "javascript": ("JavaScript (Node.js", "Node.js"),
}
_LANGUAGE_CACHE: dict[str, LanguagesStatusResponse] = {}


class Judge0UnavailableError(RuntimeError):
    """Raised when the separate Judge0 runner container cannot be reached."""


class Judge0ExecutionError(RuntimeError):
    """Raised when Judge0 rejects or fails a submission request."""


@dataclass(frozen=True)
class ResolvedLanguage:
    judge0_id: int
    judge0_name: str


def _b64_encode(text: str) -> str:
    return base64.b64encode(text.encode("utf-8")).decode("ascii")


def _b64_decode(value: str | None) -> str:
    if not value:
        return ""
    try:
        return base64.b64decode(value).decode("utf-8", errors="replace")
    except ValueError:
        return value


def _match_judge0_language(
    available: list[dict], target: SupportedLanguage
) -> ResolvedLanguage | None:
    prefixes = TARGET_LANGUAGE_MATCHERS[target]
    for prefix in prefixes:
        for item in available:
            name = str(item.get("name", ""))
            if name.startswith(prefix) and item.get("id") is not None:
                return ResolvedLanguage(judge0_id=int(item["id"]), judge0_name=name)
    return None


def fetch_runner_languages(base_url: str | None = None, use_cache: bool = False) -> LanguagesStatusResponse:
    """Query the live Judge0 /languages endpoint and verify our 4 target languages."""
    url = (base_url or settings.judge0_url).rstrip("/")
    if use_cache and url in _LANGUAGE_CACHE and _LANGUAGE_CACHE[url].runner_reachable:
        return _LANGUAGE_CACHE[url]

    try:
        with httpx.Client(timeout=8.0) as client:
            resp = client.get(f"{url}/languages")
            resp.raise_for_status()
            available = resp.json()
    except (httpx.HTTPError, ValueError) as exc:
        _LANGUAGE_CACHE.pop(url, None)
        return LanguagesStatusResponse(
            runner_url=url,
            runner_reachable=False,
            detail=f"Judge0 runner unreachable at {url}: {exc}",
            languages=[
                RunnerLanguageInfo(
                    language=lang,
                    judge0_id=None,
                    judge0_name=None,
                    verified_on_runner=False,
                )
                for lang in ("cpp", "java", "python", "javascript")
            ],
        )

    infos: list[RunnerLanguageInfo] = []
    for lang in ("cpp", "java", "python", "javascript"):
        resolved = _match_judge0_language(available, lang)
        infos.append(
            RunnerLanguageInfo(
                language=lang,
                judge0_id=resolved.judge0_id if resolved else None,
                judge0_name=resolved.judge0_name if resolved else None,
                verified_on_runner=resolved is not None,
            )
        )

    result = LanguagesStatusResponse(
        runner_url=url,
        runner_reachable=True,
        languages=infos,
    )
    _LANGUAGE_CACHE[url] = result
    return result


def execute_on_judge0(
    language: SupportedLanguage,
    source_code: str,
    stdin: str = "",
    base_url: str | None = None,
) -> ExecutionRunResponse:
    """Submit code to the isolated Judge0 runner and return normalized output."""
    url = (base_url or settings.judge0_url).rstrip("/")
    status_info = fetch_runner_languages(url, use_cache=True)
    if not status_info.runner_reachable:
        raise Judge0UnavailableError(
            status_info.detail or f"Judge0 runner unreachable at {url}."
        )

    lang_entry = next((item for item in status_info.languages if item.language == language), None)
    if lang_entry is None or lang_entry.judge0_id is None:
        raise Judge0ExecutionError(
            f"Language '{language}' was not found on the Judge0 runner at {url}."
        )

    payload = {
        "language_id": lang_entry.judge0_id,
        "source_code": _b64_encode(source_code),
        "stdin": _b64_encode(stdin),
        "cpu_time_limit": 5.0,
        "memory_limit": 262144,
    }

    try:
        with httpx.Client(timeout=30.0) as client:
            resp = client.post(
                f"{url}/submissions?base64_encoded=true&wait=true",
                json=payload,
            )
            resp.raise_for_status()
            result = resp.json()
    except httpx.TimeoutException as exc:
        raise Judge0UnavailableError("Judge0 execution request timed out.") from exc
    except (httpx.HTTPError, ValueError) as exc:
        raise Judge0ExecutionError(f"Judge0 submission error: {exc}") from exc

    status_obj = result.get("status") or {}
    return ExecutionRunResponse(
        language=language,
        judge0_language_id=lang_entry.judge0_id,
        judge0_language_name=lang_entry.judge0_name or language,
        status_id=int(status_obj.get("id", 0)),
        status_description=str(status_obj.get("description", "Unknown")),
        stdout=_b64_decode(result.get("stdout")),
        stderr=_b64_decode(result.get("stderr")),
        compile_output=_b64_decode(result.get("compile_output")),
        time=result.get("time"),
        memory=result.get("memory"),
    )
