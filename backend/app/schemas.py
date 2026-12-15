from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

RowStatus = Literal["todo", "attempted", "solved"]
SupportedLanguage = Literal["cpp", "java", "python", "javascript"]
UiLanguage = Literal["en", "hinglish"]
UserRole = Literal["student", "teacher"]


class SignupRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=4, max_length=255)
    phone: str = Field(default="", max_length=32)
    password: str = Field(min_length=6, max_length=128)
    role: UserRole = "student"
    otp_code: str | None = Field(default=None, max_length=10)


class LoginRequest(BaseModel):
    email: str = Field(min_length=4, max_length=255)
    password: str = Field(min_length=1, max_length=128)


class OtpRequest(BaseModel):
    target: str = Field(min_length=4, max_length=255)
    channel: Literal["signup", "login"] = "signup"


class OtpResponse(BaseModel):
    sent: bool
    target: str
    expires_in_seconds: int
    delivery_channel: str
    dev_otp_preview: str | None = None
    message: str


class OtpLoginRequest(BaseModel):
    target: str = Field(min_length=4, max_length=255)
    otp_code: str = Field(min_length=4, max_length=10)


class GoogleAuthRequest(BaseModel):
    email: str = Field(min_length=4, max_length=255)
    name: str = Field(min_length=2, max_length=120)
    role: UserRole = "student"


class DemoLoginRequest(BaseModel):
    role: UserRole = "student"


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    phone: str = ""
    phone_verified: bool = False
    avatar_url: str = ""
    auth_provider: str = "email"
    login_count: int = 0
    last_login_at: datetime | None = None
    role: UserRole
    created_at: datetime


class LoginUserItem(BaseModel):
    id: int
    name: str
    email: str
    phone: str
    phone_verified: bool
    role: UserRole
    auth_provider: str
    login_count: int
    last_login_at: datetime | None = None
    created_at: datetime


class LoginEventItem(BaseModel):
    id: int
    user_name: str
    email: str
    phone: str
    role: str
    auth_method: str
    created_at: datetime


class LoginAnalyticsResponse(BaseModel):
    total_users: int
    total_logins: int
    verified_phones_count: int
    users: list[LoginUserItem]
    recent_events: list[LoginEventItem]


class AuthTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class SuggestedMapping(BaseModel):
    """Best-effort column suggestions inferred from sheet headers."""

    question: str | None = None
    topic: str | None = None
    link: str | None = None


class SheetPreviewResponse(BaseModel):
    """Response returned after parsing an uploaded Excel or CSV sheet."""

    filename: str
    file_type: str
    total_rows: int
    headers: list[str]
    preview_rows: list[list[str]]
    suggested_mapping: SuggestedMapping


class SheetRowResponse(BaseModel):
    """Serialized question row inside a persisted practice sheet."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    sheet_id: int
    row_order: int
    question: str
    topic: str
    link: str
    status: RowStatus
    notes: str
    updated_at: datetime
    matched_problem_slug: str | None = None
    difficulty: str | None = None


class SheetSummaryResponse(BaseModel):
    """Summary metadata for a saved practice sheet."""

    id: int
    title: str
    filename: str
    file_type: str
    total_rows: int
    solved_count: int
    created_at: datetime


class SheetDetailResponse(BaseModel):
    """Full persisted sheet with column mapping and ordered rows."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    filename: str
    file_type: str
    question_col: str
    topic_col: str | None
    link_col: str | None
    created_at: datetime
    rows: list[SheetRowResponse]


class SheetRowUpdateRequest(BaseModel):
    """Payload to update progress status and/or notes for a single row."""

    status: RowStatus | None = None
    notes: str | None = Field(default=None, max_length=5000)


class ProblemExampleResponse(BaseModel):
    input: str
    output: str
    explanation: str


class ProblemDetailResponse(BaseModel):
    """Verified problem specification, 4-language starter code, and saved drafts."""

    slug: str
    title: str
    difficulty: str
    topic: str
    statement: str
    constraints: list[str]
    examples: list[ProblemExampleResponse]
    starter_code: dict[SupportedLanguage, str]
    drafts: dict[SupportedLanguage, str]
    sample_stdin: str


class DraftSaveRequest(BaseModel):
    code: str = Field(max_length=50000)


class DraftResponse(BaseModel):
    problem_slug: str
    language: SupportedLanguage
    code: str
    updated_at: datetime


class RunnerLanguageInfo(BaseModel):
    language: SupportedLanguage
    judge0_id: int | None
    judge0_name: str | None
    verified_on_runner: bool


class LanguagesStatusResponse(BaseModel):
    runner_url: str
    runner_reachable: bool
    detail: str | None = None
    languages: list[RunnerLanguageInfo]


class ExecutionRunRequest(BaseModel):
    language: SupportedLanguage
    source_code: str = Field(min_length=1, max_length=50000)
    stdin: str = Field(default="", max_length=20000)
    problem_slug: str | None = None


class ExecutionRunResponse(BaseModel):
    language: SupportedLanguage
    judge0_language_id: int
    judge0_language_name: str
    status_id: int
    status_description: str
    stdout: str
    stderr: str
    compile_output: str
    time: str | None = None
    memory: int | None = None


class ExecutionSubmitRequest(BaseModel):
    problem_slug: str
    language: SupportedLanguage
    source_code: str = Field(min_length=1, max_length=50000)


class SubmissionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int | None = None
    problem_slug: str
    language: SupportedLanguage
    verdict: str
    passed_count: int
    total_count: int
    failing_input: str = ""
    expected_output: str = ""
    actual_output: str = ""
    error_output: str = ""
    saved_to_db: bool = True
    created_at: datetime


class DryRunStep(BaseModel):
    step: int
    left: int
    right: int
    window_sum: int
    best_len: str
    explanation: str


class DryRunRequest(BaseModel):
    failing_input: str = ""
    ui_lang: UiLanguage = "en"


class DryRunResponse(BaseModel):
    problem_slug: str
    steps: list[DryRunStep]


class LineDoubtRequest(BaseModel):
    language: SupportedLanguage
    start_line: int = Field(ge=1)
    end_line: int = Field(ge=1)
    selected_code: str = Field(default="", max_length=5000)
    question_text: str = Field(default="", max_length=1000)
    ui_lang: UiLanguage = "en"


class LineDoubtResponse(BaseModel):
    start_line: int
    end_line: int
    topic_tag: str
    explanation: str
    tip: str


class ApproachReviewRequest(BaseModel):
    language: SupportedLanguage
    source_code: str = Field(min_length=1, max_length=50000)
    ui_lang: UiLanguage = "en"


class ApproachReviewResponse(BaseModel):
    detected_approach: str
    time_complexity: str
    space_complexity: str
    summary: str
    tradeoffs: str
    better_approach: str


class TwistSpecResponse(BaseModel):
    problem_slug: str
    twist1_title: str
    twist1_story: str
    twist1_options: list[str]
    twist2_title: str
    twist2_condition: str
    twist2_default_counterexample_target: int
    twist2_default_counterexample_nums: list[int]
    twist1_passed: bool = False
    twist2_prediction: str = ""
    twist2_reason: str = ""
    twist2_adapted: bool = False


class Twist1CheckRequest(BaseModel):
    selected_pattern: str
    ui_lang: UiLanguage = "en"


class Twist1CheckResponse(BaseModel):
    passed: bool
    feedback: str


class Twist2BreakRequest(BaseModel):
    prediction: Literal["yes", "no"]
    reason: str = Field(min_length=8, max_length=1000)
    target: int
    nums: list[int] = Field(min_length=1, max_length=50)
    language: SupportedLanguage = "python"
    source_code: str | None = None
    ui_lang: UiLanguage = "en"


class Twist2BreakResponse(BaseModel):
    broken: bool
    old_algo_output: str
    true_optimal_output: str
    feedback: str


class RevisionTaskResponse(BaseModel):
    headline: str
    reason: str
    recommended_action: str
    priority: Literal["high", "medium", "normal"]


class StudentMasteryRow(BaseModel):
    student_name: str
    base_solved: bool
    twist1_passed: bool
    twist2_adapted: bool
    attempts_count: int
    status_label: str


class TeacherInsightsResponse(BaseModel):
    problem_slug: str
    assigned_sheet_title: str | None
    total_students: int
    base_solved_count: int
    twist1_passed_count: int
    twist2_adapted_count: int
    weakest_concept: str
    students: list[StudentMasteryRow]


class WeeklyQuestionItem(BaseModel):
    question_id: str
    problem_slug: str
    problem_title: str
    topic: str
    difficulty: str
    kind: str
    source_pool: str
    prompt: str
    options: list[str]


class WeeklyTestResponse(BaseModel):
    week_key: str
    solved_pool_count: int
    reward_coins_max: int
    questions: list[WeeklyQuestionItem]


class WeeklyAnswerItem(BaseModel):
    question_id: str
    selected_option: str


class WeeklyTestSubmitRequest(BaseModel):
    answers: list[WeeklyAnswerItem]


class WeeklyQuestionVerdict(BaseModel):
    question_id: str
    problem_slug: str
    problem_title: str
    selected_option: str
    correct_option: str
    is_correct: bool
    explanation: str


class WeeklyTestSubmitResponse(BaseModel):
    week_key: str
    question_count: int
    correct_count: int
    score_percent: int
    coins_earned: int
    xp_earned: int
    bonus_unlocked: bool
    reward_title: str
    results: list[WeeklyQuestionVerdict]


class ActivityDay(BaseModel):
    date: str
    count: int


class RewardBadge(BaseModel):
    id: str
    title: str
    description: str
    unlocked: bool
    reward_coins: int


class ProfileSubmissionItem(BaseModel):
    id: int
    problem_slug: str
    problem_title: str
    language: SupportedLanguage
    verdict: str
    passed_count: int
    total_count: int
    created_at: datetime


class WeeklyHistoryItem(BaseModel):
    id: int
    week_key: str
    correct_count: int
    question_count: int
    coins_earned: int
    xp_earned: int
    created_at: datetime


class ProfileResponse(BaseModel):
    user: UserResponse
    rank_title: str
    xp: int
    coins: int
    streak_days: int
    solved_total: int
    easy_solved: int
    medium_solved: int
    sheet_solved: int
    sheet_total: int
    twists_passed: int
    language_counts: dict[str, int]
    activity_calendar: list[ActivityDay]
    badges: list[RewardBadge]
    recent_submissions: list[ProfileSubmissionItem]
    weekly_history: list[WeeklyHistoryItem]


class AvatarUpdateRequest(BaseModel):
    avatar_url: str = Field(max_length=450000)


class LeaderboardEntry(BaseModel):
    rank: int
    user_id: int
    name: str
    avatar_url: str
    role: UserRole
    rank_title: str
    coins: int
    xp: int
    solved_total: int
    streak_days: int
    twists_passed: int
    duel_wins: int


class LeaderboardResponse(BaseModel):
    entries: list[LeaderboardEntry]
    current_user_rank: int | None = None


class DuelMatchResponse(BaseModel):
    match_id: int
    opponent_name: str
    opponent_type: Literal["human", "bot"]
    bot_difficulty: str
    questions: list[WeeklyQuestionItem]


class DuelSubmitRequest(BaseModel):
    answers: list[WeeklyAnswerItem]
    elapsed_seconds: int = Field(ge=1, le=3600)


class DuelRoundResult(BaseModel):
    question_id: str
    problem_slug: str
    problem_title: str
    is_correct: bool
    correct_option: str
    explanation: str


class DuelSubmitResponse(BaseModel):
    match_id: int
    opponent_name: str
    is_bot: bool
    player_score: int
    opponent_score: int
    total_questions: int
    outcome: Literal["win", "draw", "loss"]
    coins_earned: int
    xp_earned: int
    rounds: list[DuelRoundResult]
