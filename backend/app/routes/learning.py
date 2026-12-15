from datetime import date, datetime, timedelta, timezone
import json
import random

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.data.problem_bank import PROBLEM_BANK, get_problem
from app.data.weekly_questions import WEEKLY_QUESTION_BANK
from app.db import get_db
from app.models import DuelMatch, Sheet, SheetRow, Submission, TwistAttempt, User, WeeklyTestAttempt
from app.schemas import (
    ActivityDay,
    AvatarUpdateRequest,
    DuelMatchResponse,
    DuelRoundResult,
    DuelSubmitRequest,
    DuelSubmitResponse,
    LeaderboardEntry,
    LeaderboardResponse,
    ProfileResponse,
    ProfileSubmissionItem,
    RevisionTaskResponse,
    RewardBadge,
    StudentMasteryRow,
    TeacherInsightsResponse,
    Twist1CheckRequest,
    Twist1CheckResponse,
    Twist2BreakRequest,
    Twist2BreakResponse,
    TwistSpecResponse,
    UserResponse,
    WeeklyHistoryItem,
    WeeklyQuestionItem,
    WeeklyQuestionVerdict,
    WeeklyTestResponse,
    WeeklyTestSubmitRequest,
    WeeklyTestSubmitResponse,
)
from app.services.auth_service import get_current_user, require_teacher
from app.services.code_wrappers import wrap_user_code
from app.services.judge0_client import (
    Judge0ExecutionError,
    Judge0UnavailableError,
    execute_on_judge0,
)
from app.services.problem_matcher import match_problem_slug

router = APIRouter(prefix="/learning", tags=["learning"])

DEFAULT_STUDENT = "Sakshi (You)"
REFERENCE_OLD_SLIDING_WINDOW_PY = """\
class Solution:
    def minSubArrayLen(self, target: int, nums: list[int]) -> int:
        left = 0
        total = 0
        ans = len(nums) + 1
        for right, val in enumerate(nums):
            total += val
            while total >= target:
                ans = min(ans, right - left + 1)
                total -= nums[left]
                left += 1
        return 0 if ans > len(nums) else ans
"""


def _true_min_subarray_len_with_negatives(target: int, nums: list[int]) -> int:
    """Exact oracle for small counterexamples when negative numbers are allowed."""
    n = len(nums)
    best = n + 1
    for i in range(n):
        total = 0
        for j in range(i, n):
            total += nums[j]
            if total >= target:
                best = min(best, j - i + 1)
                break
    return 0 if best > n else best


def _get_or_create_attempt(db: Session, slug: str, user: User) -> TwistAttempt:
    attempt = db.scalar(
        select(TwistAttempt).where(
            TwistAttempt.user_id == user.id,
            TwistAttempt.problem_slug == slug,
        )
    )
    if attempt is None:
        attempt = TwistAttempt(
            user_id=user.id,
            student_name=user.name,
            problem_slug=slug,
        )
        db.add(attempt)
        db.commit()
        db.refresh(attempt)
    return attempt


@router.get("/twists/{slug}", response_model=TwistSpecResponse)
def get_twist_spec(
    slug: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TwistSpecResponse:
    """Return both Interview Twists and current student progress for a problem."""
    if get_problem(slug) is None:
        raise HTTPException(status_code=404, detail="Interview twists not found for this problem.")

    twist1_passed = False
    twist2_prediction = ""
    twist2_reason = ""
    twist2_adapted = False
    try:
        attempt = db.scalar(
            select(TwistAttempt).where(
                TwistAttempt.user_id == current_user.id,
                TwistAttempt.problem_slug == slug,
            )
        )
        if attempt is not None:
            twist1_passed = attempt.twist1_passed
            twist2_prediction = attempt.twist2_prediction
            twist2_reason = attempt.twist2_reason
            twist2_adapted = attempt.twist2_adapted
    except SQLAlchemyError:
        pass

    specs = {
        "minimum-size-subarray-sum": (
            "Twist 1 (Same Algorithm, New Story — Untagged): Server Traffic Burst Window",
            "A cloud server logs positive bandwidth spikes (in MB/s) every minute in an array spikes[]. Find the minimum number of consecutive minutes needed so that total traffic is at least threshold. Which algorithmic pattern solves this in O(n) time without any tag?",
            ["Sliding Window (Two Pointers)", "Binary Search on Answer", "Dynamic Programming (0/1 Knapsack)", "Breadth-First Search (BFS)"],
            "Twist 2 (Condition Changes — Break My Code): Negative Values Allowed",
            "Now the array can include negative numbers (e.g., refunds/packet drops). First predict whether your old Sliding Window algorithm will still work, give your reason, and then run a counterexample to verify!",
            4,
            [-2, 5],
        ),
        "two-sum": (
            "Twist 1 (Same Algorithm, New Story — Untagged): Microservice Latency Pair",
            "Given response times of n microservices and a total SLA budget, find two distinct services whose combined latency equals budget in O(n) time. Which pattern solves this?",
            ["Hash Map (Complement Lookup)", "Sliding Window (Two Pointers)", "Dijkstra Shortest Path", "Topological Sort"],
            "Twist 2 (Condition Changes — Break My Code): Reusing Same Element Check",
            "If you build a value->index map first and forget to check `i != map[target - nums[i]]`, what happens on nums=[3, 2, 4], target=6?",
            6,
            [3, 2, 4],
        ),
        "best-time-to-buy-and-sell-stock": (
            "Twist 1 (Same Algorithm, New Story — Untagged): Hiking Trail Elevation Gain",
            "Given elevations along a one-way mountain trail, find the maximum uphill climb from an earlier checkpoint to a later checkpoint. Which O(n) pattern solves this?",
            ["Running Minimum + Max Difference (Greedy)", "Depth-First Search (DFS)", "Heap / Priority Queue", "Trie Prefix Tree"],
            "Twist 2 (Condition Changes — Break My Code): Multiple Transactions Allowed",
            "Now you can buy and sell multiple times (Stock II) instead of once. Will your single-pass minPrice/maxProfit algorithm still give the maximum profit?",
            0,
            [1, 5, 3, 6],
        ),
        "valid-parentheses": (
            "Twist 1 (Same Algorithm, New Story — Untagged): HTML/XML Tag Nesting Validator",
            "A compiler parses nested opening and closing tags like <div><span></span></div>. Every inner tag must close before its outer tag. Which data structure handles this in O(n)?",
            ["Stack (LIFO)", "Queue (FIFO)", "Union-Find (DSU)", "Binary Search"],
            "Twist 2 (Condition Changes — Break My Code): Wildcard '*' Allowed",
            "If '*' can represent '(', ')', or empty string, does a simple single integer balance counter still work?",
            0,
            [1, -1],
        ),
        "binary-search": (
            "Twist 1 (Same Algorithm, New Story — Untagged): First Bad Commit Finder",
            "A CI pipeline has commits [1..n] where every commit after the first broken commit fails tests. Find the first broken commit in O(log n) calls.",
            ["Binary Search", "Breadth-First Search (BFS)", "Sliding Window", "Stack"],
            "Twist 2 (Condition Changes — Break My Code): Rotated Sorted Array",
            "If the sorted array is rotated at an unknown pivot like [4, 5, 6, 1, 2] and target=1, does standard binary search still find it?",
            1,
            [4, 5, 6, 1, 2],
        ),
        "number-of-islands": (
            "Twist 1 (Same Algorithm, New Story — Untagged): Connected Server Cluster Regions",
            "Given a 2D rack grid of active ('1') and offline ('0') nodes connected orthogonally, count independent active clusters.",
            ["DFS / BFS Flood Fill (Connected Components)", "Binary Search", "Two Pointers", "Trie"],
            "Twist 2 (Condition Changes — Break My Code): Dynamic Land Additions",
            "If water cells turn into land one-by-one in a live stream (Number of Islands II), re-running full DFS on every update takes O(Q * m * n). What structure adapts incrementally?",
            0,
            [1, 1],
        ),
        "climbing-stairs": (
            "Twist 1 (Same Algorithm, New Story — Untagged): 1-Byte / 2-Byte Packet Framing",
            "A network encoder can pack messages in 1-byte or 2-byte chunks. How many distinct encodings form a total length of n bytes?",
            ["1D Dynamic Programming (Fibonacci Recurrence)", "Dijkstra Shortest Path", "Topological Sort", "Monotonic Stack"],
            "Twist 2 (Condition Changes — Break My Code): Broken Steps / Forbidden States",
            "If certain steps are broken (cannot land on them) and each step has a different toll cost, does closed-form Fibonacci still give the minimum cost?",
            3,
            [10, 15, 20],
        ),
    }
    if slug not in specs:
        raise HTTPException(status_code=404, detail="Interview twists not found for this problem.")

    t1_title, t1_story, t1_opts, t2_title, t2_cond, t2_target, t2_nums = specs[slug]
    return TwistSpecResponse(
        problem_slug=slug,
        twist1_title=t1_title,
        twist1_story=t1_story,
        twist1_options=t1_opts,
        twist2_title=t2_title,
        twist2_condition=t2_cond,
        twist2_default_counterexample_target=t2_target,
        twist2_default_counterexample_nums=t2_nums,
        twist1_passed=twist1_passed,
        twist2_prediction=twist2_prediction,
        twist2_reason=twist2_reason,
        twist2_adapted=twist2_adapted,
    )


@router.post("/twists/{slug}/twist1", response_model=Twist1CheckResponse)
def check_twist1_pattern(
    slug: str,
    payload: Twist1CheckRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Twist1CheckResponse:
    """Verify untagged pattern recognition for Twist 1."""
    expected_patterns = {
        "minimum-size-subarray-sum": "Sliding Window (Two Pointers)",
        "two-sum": "Hash Map (Complement Lookup)",
        "best-time-to-buy-and-sell-stock": "Running Minimum + Max Difference (Greedy)",
        "valid-parentheses": "Stack (LIFO)",
        "binary-search": "Binary Search",
        "number-of-islands": "DFS / BFS Flood Fill (Connected Components)",
        "climbing-stairs": "1D Dynamic Programming (Fibonacci Recurrence)",
    }
    if slug not in expected_patterns:
        raise HTTPException(status_code=404, detail="Problem twists not found.")

    passed = payload.selected_pattern == expected_patterns[slug]
    try:
        attempt = _get_or_create_attempt(db, slug, current_user)
        attempt.twist1_pattern_guess = payload.selected_pattern
        if passed:
            attempt.twist1_passed = True
        db.commit()
    except SQLAlchemyError:
        db.rollback()

    if passed:
        msg = (
            "Sahi pehchana! Kahani server traffic ki hai par values positive hain aur contiguous window chahiye — isliye Sliding Window O(n) lagega."
            if payload.ui_lang == "hinglish"
            else "Correct! Even with the server-traffic story, positive values + minimal contiguous sum >= threshold maps directly to O(n) Sliding Window."
        )
        return Twist1CheckResponse(passed=True, feedback=msg)

    msg = (
        "Phir socho: contiguous window chahiye aur saare numbers positive hain (monotonic sum). Kaunsa O(n) pattern fit hota hai?"
        if payload.ui_lang == "hinglish"
        else "Not quite — look for the O(n) pattern that expands/shrinks a contiguous window over positive numbers."
    )
    return Twist1CheckResponse(passed=False, feedback=msg)


def _true_unlimited_stock_profit(prices: list[int]) -> str:
    return str(sum(max(0, prices[i] - prices[i - 1]) for i in range(1, len(prices))))


def _true_two_sum_distinct(target: int, nums: list[int]) -> str:
    seen: dict[int, int] = {}
    for idx, val in enumerate(nums):
        comp = target - val
        if comp in seen:
            return f"{seen[comp]} {idx}"
        seen[val] = idx
    return ""


def _true_rotated_search(target: int, nums: list[int]) -> str:
    try:
        return str(nums.index(target))
    except ValueError:
        return "-1"


REFERENCE_OLD_STOCK_PY = """\
class Solution:
    def maxProfit(self, prices: list[int]) -> int:
        min_p = prices[0]
        best = 0
        for p in prices:
            min_p = min(min_p, p)
            best = max(best, p - min_p)
        return best
"""

REFERENCE_BUGGY_TWO_SUM_PY = """\
class Solution:
    def twoSum(self, nums: list[int], target: int) -> list[int]:
        mp = {val: idx for idx, val in enumerate(nums)}
        for idx, val in enumerate(nums):
            comp = target - val
            if comp in mp:
                return [idx, mp[comp]]
        return []
"""

REFERENCE_OLD_BS_PY = """\
class Solution:
    def search(self, nums: list[int], target: int) -> int:
        left, right = 0, len(nums) - 1
        while left <= right:
            mid = (left + right) // 2
            if nums[mid] == target:
                return mid
            if nums[mid] < target:
                left = mid + 1
            else:
                right = mid - 1
        return -1
"""


@router.post("/twists/{slug}/break-my-code", response_model=Twist2BreakResponse)
def run_break_my_code(
    slug: str,
    payload: Twist2BreakRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Twist2BreakResponse:
    """Run counterexample on Judge0 against old algorithm vs true changed-condition answer."""
    supported_break = {
        "minimum-size-subarray-sum": REFERENCE_OLD_SLIDING_WINDOW_PY,
        "best-time-to-buy-and-sell-stock": REFERENCE_OLD_STOCK_PY,
        "two-sum": REFERENCE_BUGGY_TWO_SUM_PY,
        "binary-search": REFERENCE_OLD_BS_PY,
    }
    if slug not in supported_break:
        raise HTTPException(
            status_code=400,
            detail="Live Break My Code runner supports Subarray Sum, Stock, Two Sum, and Binary Search.",
        )

    stdin = f"{payload.target}\n{len(payload.nums)}\n{' '.join(str(x) for x in payload.nums)}\n"
    lang_to_run = payload.language if payload.source_code else "python"
    code_to_wrap = payload.source_code or supported_break[slug]
    wrapped = wrap_user_code(slug, lang_to_run, code_to_wrap)

    try:
        runner_res = execute_on_judge0(language=lang_to_run, source_code=wrapped, stdin=stdin)
    except Judge0UnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Judge0ExecutionError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    if runner_res.status_id != 3:
        raise HTTPException(
            status_code=400,
            detail=runner_res.compile_output or runner_res.stderr or runner_res.status_description,
        )

    old_output = runner_res.stdout.strip()
    if slug == "best-time-to-buy-and-sell-stock":
        true_optimal = _true_unlimited_stock_profit(payload.nums)
    elif slug == "two-sum":
        true_optimal = _true_two_sum_distinct(payload.target, payload.nums)
    elif slug == "binary-search":
        true_optimal = _true_rotated_search(payload.target, payload.nums)
    else:
        true_optimal = str(_true_min_subarray_len_with_negatives(payload.target, payload.nums))

    broken = old_output != true_optimal
    adapted = broken and payload.prediction == "no"

    try:
        attempt = _get_or_create_attempt(db, slug, current_user)
        attempt.twist2_prediction = payload.prediction
        attempt.twist2_reason = payload.reason
        attempt.twist2_counterexample = f"target={payload.target}, nums={payload.nums}"[:255]
        if adapted:
            attempt.twist2_adapted = True
        db.commit()
    except SQLAlchemyError:
        db.rollback()

    if broken:
        feedback = (
            f"Counterexample PROVED it! Purana algo '{old_output}' deta hai, jabki sahi answer '{true_optimal}' hai."
            if payload.ui_lang == "hinglish"
            else f"Counterexample PROVED it! Old algorithm outputs '{old_output}', while true answer is '{true_optimal}'."
        )
    else:
        feedback = (
            f"Is input par dono ka output '{old_output}' aaya! Default counterexample try karo."
            if payload.ui_lang == "hinglish"
            else f"Both returned '{old_output}' on this input. Try the suggested counterexample to expose the bug."
        )

    return Twist2BreakResponse(
        broken=broken,
        old_algo_output=old_output,
        true_optimal_output=true_optimal,
        feedback=feedback,
    )


@router.get("/revision/{slug}", response_model=RevisionTaskResponse)
def get_next_revision_task(
    slug: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> RevisionTaskResponse:
    """Compute rule-based next revision task from attempts, WA count, and twist mastery."""
    base_solved = False
    twist1_passed = False
    twist2_adapted = False
    wa_count = 0

    try:
        attempt = db.scalar(
            select(TwistAttempt).where(
                TwistAttempt.user_id == current_user.id,
                TwistAttempt.problem_slug == slug,
            )
        )
        if attempt is not None:
            base_solved = attempt.base_solved
            twist1_passed = attempt.twist1_passed
            twist2_adapted = attempt.twist2_adapted

        wa_count = db.scalar(
            select(func.count(Submission.id)).where(
                Submission.user_id == current_user.id,
                Submission.problem_slug == slug,
                Submission.verdict != "Accepted",
            )
        ) or 0
    except SQLAlchemyError:
        pass

    if not base_solved:
        return RevisionTaskResponse(
            headline="Solve Base Problem (Minimum Size Subarray Sum)",
            reason="You have not yet recorded an Accepted base submission.",
            recommended_action="Complete the O(n) Sliding Window solution and click Submit.",
            priority="high",
        )
    if not twist1_passed:
        return RevisionTaskResponse(
            headline="Complete Twist 1: Untagged Pattern Recognition",
            reason="Base problem is solved, but pattern transfer to a new story is still pending.",
            recommended_action="Open the Interview Twist tab and identify the pattern for Server Traffic Burst.",
            priority="high",
        )
    if not twist2_adapted:
        return RevisionTaskResponse(
            headline="Complete Twist 2: Break My Code (Negative Numbers)",
            reason="Pattern works for positive integers, but constraint adaptation has not been verified yet.",
            recommended_action="Predict why negatives break Sliding Window and run target=4, nums=[-2, 5].",
            priority="high",
        )
    if wa_count >= 2:
        return RevisionTaskResponse(
            headline="Schedule 48-Hour Timed Re-Solve (Sliding Window)",
            reason=f"You mastered the twists after {wa_count} failed attempt(s) on the base problem.",
            recommended_action="Re-solve Minimum Size Subarray Sum in 10 minutes without checking notes.",
            priority="medium",
        )
    return RevisionTaskResponse(
        headline="Advance to Next Sheet Topic",
        reason="Base problem, Twist 1 pattern transfer, and Twist 2 constraint adaptation are all complete!",
        recommended_action="Return to your Practice Sheet and pick the next Todo question.",
        priority="normal",
    )


@router.post("/teacher/seed-demo", response_model=TeacherInsightsResponse)
def seed_teacher_demo_class(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_teacher),
) -> TeacherInsightsResponse:
    """Seed realistic peer student rows alongside live student progress for Teacher Demo."""
    peers = [
        ("Aarav Mehta", True, True, False, "no", "Negatives break shrink", "target=4, nums=[-2, 5]"),
        ("Priya Nair", True, True, True, "no", "Prefix sum deque needed", "target=4, nums=[-2, 5]"),
        ("Rohan Verma", True, False, False, "", "", ""),
    ]
    try:
        for name, base_ok, t1_ok, t2_ok, pred, reason, ce in peers:
            existing = db.scalar(
                select(TwistAttempt).where(
                    TwistAttempt.student_name == name,
                    TwistAttempt.problem_slug == "minimum-size-subarray-sum",
                )
            )
            if existing is None:
                db.add(
                    TwistAttempt(
                        student_name=name,
                        problem_slug="minimum-size-subarray-sum",
                        base_solved=base_ok,
                        twist1_pattern_guess="Sliding Window (Two Pointers)" if t1_ok else "Binary Search on Answer",
                        twist1_passed=t1_ok,
                        twist2_prediction=pred,
                        twist2_reason=reason,
                        twist2_counterexample=ce,
                        twist2_adapted=t2_ok,
                    )
                )
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=503,
            detail="Database is unavailable. Please ensure PostgreSQL is running.",
        ) from exc

    return get_teacher_insights(db=db, current_user=current_user)


@router.get("/teacher/insights", response_model=TeacherInsightsResponse)
def get_teacher_insights(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_teacher),
) -> TeacherInsightsResponse:
    """Aggregate class-level mastery across Base, Twist 1, and Twist 2."""
    slug = "minimum-size-subarray-sum"
    assigned_sheet_title: str | None = None
    attempts: list[TwistAttempt] = []
    student_sub_count = 0

    try:
        latest_sheet = db.scalar(select(Sheet).order_by(Sheet.created_at.desc(), Sheet.id.desc()))
        if latest_sheet is not None:
            assigned_sheet_title = latest_sheet.title

        attempts = list(
            db.scalars(
                select(TwistAttempt)
                .where(TwistAttempt.problem_slug == slug)
                .order_by(TwistAttempt.id.asc())
            ).all()
        )
        student_sub_count = db.scalar(
            select(func.count(Submission.id)).where(Submission.problem_slug == slug)
        ) or 0
    except SQLAlchemyError:
        pass

    students: list[StudentMasteryRow] = []
    for row in attempts:
        if row.base_solved and row.twist1_passed and row.twist2_adapted:
            label = "Mastered All 3 Stages"
        elif row.base_solved and row.twist1_passed:
            label = "Needs Constraint Adaptation (Twist 2)"
        elif row.base_solved:
            label = "Needs Pattern Transfer (Twist 1)"
        else:
            label = "In Progress (Base)"

        students.append(
            StudentMasteryRow(
                student_name=row.student_name,
                base_solved=row.base_solved,
                twist1_passed=row.twist1_passed,
                twist2_adapted=row.twist2_adapted,
                attempts_count=student_sub_count if row.student_name == DEFAULT_STUDENT else 1,
                status_label=label,
            )
        )

    total = len(students)
    base_cnt = sum(1 for s in students if s.base_solved)
    t1_cnt = sum(1 for s in students if s.twist1_passed)
    t2_cnt = sum(1 for s in students if s.twist2_adapted)

    if total == 0:
        weakest = "No student attempts recorded yet — solve the problem or click 'Load Demo Class Data'."
    elif t2_cnt <= t1_cnt and t2_cnt < total:
        weakest = (
            f"Changed-Constraint Adaptation (Negative Numbers / Monotonicity): "
            f"{base_cnt}/{total} solved Base, but only {t2_cnt}/{total} adapted in Twist 2."
        )
    elif t1_cnt < base_cnt:
        weakest = (
            f"Untagged Pattern Recognition (Twist 1): "
            f"{base_cnt}/{total} solved Base, but only {t1_cnt}/{total} recognized the pattern in a new story."
        )
    else:
        weakest = "Class is performing well across Base, Pattern Transfer, and Constraint Adaptation!"

    return TeacherInsightsResponse(
        problem_slug=slug,
        assigned_sheet_title=assigned_sheet_title,
        total_students=total,
        base_solved_count=base_cnt,
        twist1_passed_count=t1_cnt,
        twist2_adapted_count=t2_cnt,
        weakest_concept=weakest,
        students=students,
    )


def _current_week_key() -> str:
    iso = datetime.now(timezone.utc).isocalendar()
    return f"{iso.year}-W{iso.week:02d}"


def _collect_user_solved_slugs(db: Session, user_id: int) -> set[str]:
    solved: set[str] = set()
    accepted_subs = db.scalars(
        select(Submission.problem_slug).where(
            Submission.user_id == user_id,
            Submission.verdict == "Accepted",
        )
    ).all()
    solved.update(accepted_subs)

    twist_solved = db.scalars(
        select(TwistAttempt.problem_slug).where(
            TwistAttempt.user_id == user_id,
            TwistAttempt.base_solved.is_(True),
        )
    ).all()
    solved.update(twist_solved)

    rows = db.execute(
        select(SheetRow.question, SheetRow.link, SheetRow.status)
        .join(Sheet, SheetRow.sheet_id == Sheet.id)
        .where(Sheet.user_id == user_id, SheetRow.status == "solved")
    ).all()
    for question, link, _ in rows:
        slug = match_problem_slug(question, link)
        if slug:
            solved.add(slug)
    return solved


@router.get("/weekly-test", response_model=WeeklyTestResponse)
def get_weekly_test(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> WeeklyTestResponse:
    """Build a randomized Weekly Revision Test prioritizing problems the student already solved."""
    solved_slugs: set[str] = set()
    try:
        solved_slugs = _collect_user_solved_slugs(db, current_user.id)
    except SQLAlchemyError:
        pass

    solved_pool = [q for q in WEEKLY_QUESTION_BANK if q.problem_slug in solved_slugs]
    warmup_pool = [q for q in WEEKLY_QUESTION_BANK if q.problem_slug not in solved_slugs]

    random.shuffle(solved_pool)
    random.shuffle(warmup_pool)

    chosen = solved_pool[:4]
    if len(chosen) < 4:
        chosen.extend(warmup_pool[: 4 - len(chosen)])

    items: list[WeeklyQuestionItem] = []
    for q in chosen:
        opts = list(q.options)
        random.shuffle(opts)
        pool_label = "Your Solved Pool" if q.problem_slug in solved_slugs else "Sheet Practice Warmup"
        items.append(
            WeeklyQuestionItem(
                question_id=q.question_id,
                problem_slug=q.problem_slug,
                problem_title=q.problem_title,
                topic=q.topic,
                difficulty=q.difficulty,
                kind=q.kind,
                source_pool=pool_label,
                prompt=q.prompt,
                options=opts,
            )
        )

    return WeeklyTestResponse(
        week_key=_current_week_key(),
        solved_pool_count=len(solved_slugs),
        reward_coins_max=len(items) * 20 + 40,
        questions=items,
    )


@router.post("/weekly-test/submit", response_model=WeeklyTestSubmitResponse)
def submit_weekly_test(
    payload: WeeklyTestSubmitRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> WeeklyTestSubmitResponse:
    """Grade Weekly Revision Test answers, award Coins/XP, and persist attempt."""
    spec_map = {q.question_id: q for q in WEEKLY_QUESTION_BANK}
    if not payload.answers:
        raise HTTPException(status_code=400, detail="Please answer at least one question before submitting.")

    results: list[WeeklyQuestionVerdict] = []
    correct_count = 0
    for ans in payload.answers:
        spec = spec_map.get(ans.question_id)
        if spec is None:
            raise HTTPException(status_code=404, detail=f"Unknown question_id: {ans.question_id}")
        is_ok = ans.selected_option.strip() == spec.correct_option
        if is_ok:
            correct_count += 1
        results.append(
            WeeklyQuestionVerdict(
                question_id=spec.question_id,
                problem_slug=spec.problem_slug,
                problem_title=spec.problem_title,
                selected_option=ans.selected_option,
                correct_option=spec.correct_option,
                is_correct=is_ok,
                explanation=spec.explanation,
            )
        )

    total = len(results)
    pct = round((correct_count / total) * 100)
    bonus = pct >= 75
    coins = correct_count * 20 + (40 if bonus else 0)
    xp = correct_count * 35 + (60 if bonus else 15)
    reward_title = (
        "Weekly Gold Chest Unlocked!"
        if pct == 100
        else "Pattern Mastery Chest Unlocked!"
        if bonus
        else "Weekly Warmup Completed"
    )
    week_key = _current_week_key()

    try:
        attempt = WeeklyTestAttempt(
            user_id=current_user.id,
            week_key=week_key,
            question_count=total,
            correct_count=correct_count,
            coins_earned=coins,
            xp_earned=xp,
            summary_json=json.dumps(
                [{"q": r.question_id, "ok": r.is_correct} for r in results]
            ),
        )
        db.add(attempt)
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=503,
            detail="Database is unavailable. Please ensure PostgreSQL is running.",
        ) from exc

    return WeeklyTestSubmitResponse(
        week_key=week_key,
        question_count=total,
        correct_count=correct_count,
        score_percent=pct,
        coins_earned=coins,
        xp_earned=xp,
        bonus_unlocked=bonus,
        reward_title=reward_title,
        results=results,
    )


def _compute_streak_days(active_dates: set[date]) -> int:
    if not active_dates:
        return 0
    today = datetime.now(timezone.utc).date()
    cursor = today if today in active_dates else (today - timedelta(days=1))
    streak = 0
    while cursor in active_dates:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


def _compute_user_summary(db: Session, user: User) -> dict:
    submissions = list(
        db.scalars(
            select(Submission)
            .where(Submission.user_id == user.id)
            .order_by(Submission.created_at.desc(), Submission.id.desc())
        ).all()
    )
    twist_attempts = list(
        db.scalars(select(TwistAttempt).where(TwistAttempt.user_id == user.id)).all()
    )
    weekly_attempts = list(
        db.scalars(
            select(WeeklyTestAttempt)
            .where(WeeklyTestAttempt.user_id == user.id)
            .order_by(WeeklyTestAttempt.created_at.desc(), WeeklyTestAttempt.id.desc())
        ).all()
    )
    duel_matches = list(
        db.scalars(
            select(DuelMatch).where(
                DuelMatch.challenger_id == user.id, DuelMatch.status == "completed"
            )
        ).all()
    )
    sheet_rows = db.execute(
        select(SheetRow.question, SheetRow.link, SheetRow.status)
        .join(Sheet, SheetRow.sheet_id == Sheet.id)
        .where(Sheet.user_id == user.id)
    ).all()

    solved_slugs: set[str] = set()
    accepted_langs: set[str] = set()
    lang_counts: dict[str, int] = {"python": 0, "cpp": 0, "java": 0, "javascript": 0}
    day_counts: dict[date, int] = {}

    for sub in submissions:
        day = sub.created_at.date() if sub.created_at else datetime.now(timezone.utc).date()
        day_counts[day] = day_counts.get(day, 0) + 1
        if sub.language in lang_counts and sub.verdict == "Accepted":
            lang_counts[sub.language] += 1
            accepted_langs.add(sub.language)
            solved_slugs.add(sub.problem_slug)

    sheet_total = len(sheet_rows)
    sheet_solved = sum(1 for _, _, st in sheet_rows if st == "solved")
    for question, link, status in sheet_rows:
        if status == "solved":
            matched = match_problem_slug(question, link)
            if matched:
                solved_slugs.add(matched)

    t1_count = sum(1 for t in twist_attempts if t.twist1_passed)
    t2_count = sum(1 for t in twist_attempts if t.twist2_adapted)
    for t in twist_attempts:
        if t.base_solved:
            solved_slugs.add(t.problem_slug)
        day = t.updated_at.date() if t.updated_at else datetime.now(timezone.utc).date()
        day_counts[day] = day_counts.get(day, 0) + 1

    weekly_coins = sum(w.coins_earned for w in weekly_attempts)
    weekly_xp = sum(w.xp_earned for w in weekly_attempts)
    for w in weekly_attempts:
        day = w.created_at.date() if w.created_at else datetime.now(timezone.utc).date()
        day_counts[day] = day_counts.get(day, 0) + 1

    duel_wins = sum(1 for d in duel_matches if d.winner_name == user.name)
    duel_coins = sum(d.coins_awarded for d in duel_matches)
    for d in duel_matches:
        day = d.created_at.date() if d.created_at else datetime.now(timezone.utc).date()
        day_counts[day] = day_counts.get(day, 0) + 1

    easy_solved = sum(
        1 for slug in solved_slugs if slug in PROBLEM_BANK and PROBLEM_BANK[slug].difficulty == "Easy"
    )
    medium_solved = sum(
        1 for slug in solved_slugs if slug in PROBLEM_BANK and PROBLEM_BANK[slug].difficulty == "Medium"
    )
    solved_total = max(len(solved_slugs), sheet_solved)

    badges = [
        RewardBadge(
            id="first-solve",
            title="First Solve",
            description="Solve your first DSA problem on NextCode",
            unlocked=solved_total >= 1,
            reward_coins=25,
        ),
        RewardBadge(
            id="pattern-spotter",
            title="Pattern Spotter",
            description="Identify an untagged algorithm pattern in Twist 1",
            unlocked=t1_count >= 1,
            reward_coins=35,
        ),
        RewardBadge(
            id="constraint-breaker",
            title="Constraint Breaker",
            description="Break an old algorithm in Twist 2 (Break My Code)",
            unlocked=t2_count >= 1,
            reward_coins=50,
        ),
        RewardBadge(
            id="polyglot",
            title="Polyglot Coder",
            description="Pass Accepted solutions in 2+ programming languages",
            unlocked=len(accepted_langs) >= 2,
            reward_coins=60,
        ),
        RewardBadge(
            id="weekly-champion",
            title="Weekly Challenger",
            description="Complete a Weekly Revision Test",
            unlocked=len(weekly_attempts) >= 1,
            reward_coins=40,
        ),
        RewardBadge(
            id="sheet-finisher",
            title="Placement Streak",
            description="Mark 5+ sheet problems as Solved",
            unlocked=sheet_solved >= 5 or solved_total >= 5,
            reward_coins=100,
        ),
    ]
    badge_coins = sum(b.reward_coins for b in badges if b.unlocked)
    coins = solved_total * 15 + (t1_count + t2_count) * 20 + weekly_coins + duel_coins + badge_coins
    xp = solved_total * 50 + (t1_count + t2_count) * 40 + weekly_xp + duel_wins * 75 + len(submissions) * 10
    rank_title = (
        "Interview Grandmaster"
        if xp >= 600
        else "Pattern Architect"
        if xp >= 250
        else "Sheet Challenger"
        if xp >= 80
        else "DSA Explorer"
    )
    return {
        "submissions": submissions,
        "weekly_attempts": weekly_attempts,
        "day_counts": day_counts,
        "lang_counts": lang_counts,
        "solved_total": solved_total,
        "easy_solved": easy_solved,
        "medium_solved": medium_solved,
        "sheet_solved": sheet_solved,
        "sheet_total": sheet_total,
        "twists_passed": t1_count + t2_count,
        "duel_wins": duel_wins,
        "badges": badges,
        "coins": coins,
        "xp": xp,
        "streak_days": _compute_streak_days(set(day_counts.keys())),
        "rank_title": rank_title,
    }


@router.get("/profile", response_model=ProfileResponse)
def get_user_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileResponse:
    """Return LeetCode-style profile metrics, heatmap, badges, and reward totals."""
    summary = _compute_user_summary(db, current_user)
    today = datetime.now(timezone.utc).date()
    day_counts: dict[date, int] = summary["day_counts"]
    calendar = [
        ActivityDay(
            date=(today - timedelta(days=offset)).isoformat(),
            count=day_counts.get(today - timedelta(days=offset), 0),
        )
        for offset in range(83, -1, -1)
    ]

    recent_subs = [
        ProfileSubmissionItem(
            id=sub.id,
            problem_slug=sub.problem_slug,
            problem_title=PROBLEM_BANK[sub.problem_slug].title
            if sub.problem_slug in PROBLEM_BANK
            else sub.problem_slug,
            language=sub.language,  # type: ignore[arg-type]
            verdict=sub.verdict,
            passed_count=sub.passed_count,
            total_count=sub.total_count,
            created_at=sub.created_at,
        )
        for sub in summary["submissions"][:10]
    ]

    weekly_hist = [
        WeeklyHistoryItem(
            id=w.id,
            week_key=w.week_key,
            correct_count=w.correct_count,
            question_count=w.question_count,
            coins_earned=w.coins_earned,
            xp_earned=w.xp_earned,
            created_at=w.created_at,
        )
        for w in summary["weekly_attempts"][:8]
    ]

    return ProfileResponse(
        user=UserResponse.model_validate(current_user),
        rank_title=summary["rank_title"],
        xp=summary["xp"],
        coins=summary["coins"],
        streak_days=summary["streak_days"],
        solved_total=summary["solved_total"],
        easy_solved=summary["easy_solved"],
        medium_solved=summary["medium_solved"],
        sheet_solved=summary["sheet_solved"],
        sheet_total=summary["sheet_total"],
        twists_passed=summary["twists_passed"],
        language_counts=summary["lang_counts"],
        activity_calendar=calendar,
        badges=summary["badges"],
        recent_submissions=recent_subs,
        weekly_history=weekly_hist,
    )


@router.patch("/profile/avatar", response_model=UserResponse)
def update_profile_avatar(
    payload: AvatarUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> UserResponse:
    """Save a custom uploaded image data-URL or safe avatar preset for the current user."""
    raw = payload.avatar_url.strip()
    if raw and not (raw.startswith("data:image/") or raw.startswith("https://") or raw.startswith("/")):
        raise HTTPException(status_code=400, detail="Unsupported avatar image format.")
    try:
        current_user.avatar_url = raw
        db.commit()
        db.refresh(current_user)
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(status_code=503, detail="Database error saving avatar.") from exc
    return UserResponse.model_validate(current_user)


@router.get("/leaderboard", response_model=LeaderboardResponse)
def get_leaderboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> LeaderboardResponse:
    """Rank all NextCode users by XP, Coins, Solved Count, and 1v1 Duel Wins."""
    users = list(db.scalars(select(User)).all())
    scored: list[tuple[int, int, User, dict]] = []
    for u in users:
        s = _compute_user_summary(db, u)
        scored.append((s["xp"], s["coins"], u, s))
    scored.sort(key=lambda row: (row[0], row[1], row[3]["solved_total"]), reverse=True)

    entries: list[LeaderboardEntry] = []
    current_rank: int | None = None
    for idx, (_, _, u, s) in enumerate(scored, start=1):
        if u.id == current_user.id:
            current_rank = idx
        entries.append(
            LeaderboardEntry(
                rank=idx,
                user_id=u.id,
                name=u.name,
                avatar_url=u.avatar_url or "",
                role=u.role,  # type: ignore[arg-type]
                rank_title=s["rank_title"],
                coins=s["coins"],
                xp=s["xp"],
                solved_total=s["solved_total"],
                streak_days=s["streak_days"],
                twists_passed=s["twists_passed"],
                duel_wins=s["duel_wins"],
            )
        )
    return LeaderboardResponse(entries=entries, current_user_rank=current_rank)


@router.post("/arena/matchmake", response_model=DuelMatchResponse)
def matchmake_duel(
    mode: str = "auto",
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DuelMatchResponse:
    """Pair with an available peer or fallback seamlessly to AlgoBot (Computer Opponent)."""
    cutoff = datetime.now(timezone.utc) - timedelta(seconds=30)
    human_peer = None
    if mode != "bot":
        human_peer = db.scalar(
            select(DuelMatch)
            .where(
                DuelMatch.status == "waiting",
                DuelMatch.challenger_id != current_user.id,
                DuelMatch.created_at >= cutoff,
            )
            .order_by(DuelMatch.created_at.desc())
        )

    pool = list(WEEKLY_QUESTION_BANK)
    random.shuffle(pool)
    chosen = pool[:4]
    bot_names = ("AlgoBot · Easy", "WindowWizard Bot · Med", "GraphMaster AI · Pro")
    bot_name = random.choice(bot_names)
    bot_diff = "Medium"

    if human_peer is not None:
        ids = json.loads(human_peer.question_ids_json)
        id_map = {q.question_id: q for q in WEEKLY_QUESTION_BANK}
        chosen = [id_map[qid] for qid in ids if qid in id_map] or chosen
        opponent_name = human_peer.challenger_name
        opponent_id = human_peer.challenger_id
        is_bot = False
        human_peer.status = "paired"
    else:
        opponent_name = bot_name
        opponent_id = None
        is_bot = True

    match = DuelMatch(
        challenger_id=current_user.id,
        challenger_name=current_user.name,
        opponent_id=opponent_id,
        opponent_name=opponent_name,
        is_bot=is_bot,
        status="active",
        question_ids_json=json.dumps([q.question_id for q in chosen]),
    )
    db.add(match)
    db.commit()
    db.refresh(match)

    q_items = []
    for q in chosen:
        opts = list(q.options)
        random.shuffle(opts)
        q_items.append(
            WeeklyQuestionItem(
                question_id=q.question_id,
                problem_slug=q.problem_slug,
                problem_title=q.problem_title,
                topic=q.topic,
                difficulty=q.difficulty,
                kind=q.kind,
                source_pool="1v1 Arena Pool",
                prompt=q.prompt,
                options=opts,
            )
        )

    return DuelMatchResponse(
        match_id=match.id,
        opponent_name=opponent_name,
        opponent_type="bot" if is_bot else "human",
        bot_difficulty=bot_diff if is_bot else "Live Peer",
        questions=q_items,
    )


@router.post("/arena/{match_id}/submit", response_model=DuelSubmitResponse)
def submit_duel_match(
    match_id: int,
    payload: DuelSubmitRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DuelSubmitResponse:
    """Grade a 1v1 Arena match against Computer Bot or peer and award win Coins/XP."""
    match = db.get(DuelMatch, match_id)
    if match is None or match.challenger_id != current_user.id:
        raise HTTPException(status_code=404, detail="Arena match not found.")

    spec_map = {q.question_id: q for q in WEEKLY_QUESTION_BANK}
    player_score = 0
    rounds: list[DuelRoundResult] = []
    for ans in payload.answers:
        spec = spec_map.get(ans.question_id)
        if spec is None:
            continue
        ok = ans.selected_option.strip() == spec.correct_option
        if ok:
            player_score += 1
        rounds.append(
            DuelRoundResult(
                question_id=spec.question_id,
                problem_slug=spec.problem_slug,
                problem_title=spec.problem_title,
                is_correct=ok,
                correct_option=spec.correct_option,
                explanation=spec.explanation,
            )
        )

    total = len(rounds) or 4
    opp_score = random.choice([2, 2, 3]) if match.is_bot else random.randint(2, total)
    if player_score > opp_score:
        outcome = "win"
        coins = 50
        xp = 80
        winner = current_user.name
    elif player_score == opp_score:
        outcome = "draw"
        coins = 25
        xp = 40
        winner = "Draw"
    else:
        outcome = "loss"
        coins = 10
        xp = 20
        winner = match.opponent_name

    match.challenger_score = player_score
    match.opponent_score = opp_score
    match.winner_name = winner
    match.coins_awarded = coins
    match.status = "completed"
    match.completed_at = datetime.now(timezone.utc)
    db.commit()

    return DuelSubmitResponse(
        match_id=match.id,
        opponent_name=match.opponent_name,
        is_bot=match.is_bot,
        player_score=player_score,
        opponent_score=opp_score,
        total_questions=total,
        outcome=outcome,
        coins_earned=coins,
        xp_earned=xp,
        rounds=rounds,
    )
