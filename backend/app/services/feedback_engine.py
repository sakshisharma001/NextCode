import ast
import re
from typing import Literal

from app.schemas import (
    ApproachReviewResponse,
    DryRunStep,
    LineDoubtResponse,
    SupportedLanguage,
)

UiLang = Literal["en", "hinglish"]


def get_dry_run_steps(
    problem_slug: str,
    failing_input: str,
    ui_lang: UiLang = "en",
) -> list[DryRunStep]:
    """Return curated step-by-step dry run trace for the hero problem."""
    if problem_slug != "minimum-size-subarray-sum":
        return []

    # Default curated trace on primary sample: target = 7, nums = [2, 3, 1, 2, 4, 3]
    # Also provides a compact trace if failing on the all-ones no-solution case.
    if "11" in failing_input and "1, 1, 1" in failing_input:
        steps_data = [
            (0, 0, 2, "0 (none)", "Expand right=0: sum=2 < 11, keep expanding.", "right=0 badhaya: sum=2 < 11, abhi expand karte raho."),
            (0, 5, 6, "0 (none)", "Reached end with total sum=6 < 11; while(sum>=11) never triggers.", "End tak pahunche, total sum=6 < 11; shrink loop kabhi nahi chala."),
            (0, 5, 6, "0", "No valid subarray exists -> return 0 (make sure you do not return INF/n+1!).", "Koi valid subarray nahi mila -> 0 return karo (INF ya n+1 mat return karna!)."),
        ]
    else:
        steps_data = [
            (0, 0, 2, "INF", "Expand right=0 (val=2): window=[2], sum=2 < 7.", "right=0 (val=2) add kiya: window=[2], sum=2 < 7."),
            (0, 1, 5, "INF", "Expand right=1 (val=3): window=[2,3], sum=5 < 7.", "right=1 (val=3) add kiya: window=[2,3], sum=5 < 7."),
            (0, 2, 6, "INF", "Expand right=2 (val=1): window=[2,3,1], sum=6 < 7.", "right=2 (val=1) add kiya: window=[2,3,1], sum=6 < 7."),
            (0, 3, 8, "4", "Expand right=3 (val=2): sum=8 >= 7! Record len=4, shrink left=0 -> sum=6.", "right=3 (val=2) par sum=8 >= 7! len=4 record karo, left=0 hatao -> sum=6."),
            (1, 4, 10, "3 -> 2", "Expand right=4 (val=4): sum=10 >= 7! Shrink left=1 (len=4->3), shrink left=2 (sum=6 < 7).", "right=4 (val=4) par sum=10 >= 7! While loop se left=1 aur left=2 shrink karo."),
            (3, 5, 9, "2", "Expand right=5 (val=3): sum=9 >= 7! Shrink left=3 (sum=7, len=3), shrink left=4 (sum=3, len=2 -> best!).", "right=5 (val=3) par sum=9 >= 7! Shrink karke [4,3] milta hai — minimal length = 2!"),
        ]

    return [
        DryRunStep(
            step=idx + 1,
            left=left,
            right=right,
            window_sum=w_sum,
            best_len=best,
            explanation=hinglish_msg if ui_lang == "hinglish" else en_msg,
        )
        for idx, (left, right, w_sum, best, en_msg, hinglish_msg) in enumerate(steps_data)
    ]


def answer_line_doubt(
    problem_slug: str,
    language: SupportedLanguage,
    start_line: int,
    end_line: int,
    selected_code: str,
    question_text: str = "",
    ui_lang: UiLang = "en",
) -> LineDoubtResponse:
    """Return curated contextual explanation for a selected code line range."""
    snippet = selected_code.strip()
    lowered = f"{snippet} {question_text}".lower()

    if problem_slug != "minimum-size-subarray-sum":
        msg = (
            "Check loop bounds and return value when no valid answer is found."
            if ui_lang == "en"
            else "Loop bounds aur fallback return value check karo."
        )
        return LineDoubtResponse(
            start_line=start_line,
            end_line=end_line,
            topic_tag="General",
            explanation=msg,
            tip=msg,
        )

    if "if" in lowered and ("total" in lowered or "sum" in lowered) and "while" not in lowered:
        if ui_lang == "hinglish":
            return LineDoubtResponse(
                start_line=start_line,
                end_line=end_line,
                topic_tag="Shrink Condition (if vs while)",
                explanation="Yahan `if` use karne par window sirf 1 step shrink hoti hai. Agar window ke end mein bada number aaya ho (jaise [1,1,1,7]), toh `while (sum >= target)` lagana zaroori hai taaki saare extra left elements nikal sakein.",
                tip="`if` ko `while (total >= target)` se replace karke dekho.",
            )
        return LineDoubtResponse(
            start_line=start_line,
            end_line=end_line,
            topic_tag="Shrink Condition (if vs while)",
            explanation="Using `if` only shrinks the window once. When a large element enters on the right, you must use `while (sum >= target)` to keep shrinking from the left until the window is minimal.",
            tip="Replace `if` with `while (total >= target)`.",
        )

    if "right - left" in lowered or "r - l" in lowered:
        if ui_lang == "hinglish":
            return LineDoubtResponse(
                start_line=start_line,
                end_line=end_line,
                topic_tag="Window Length Formula",
                explanation="0-based indexing mein `left` se `right` (dono included) tak elements ki ginti `right - left + 1` hoti hai. Agar `+ 1` bhool jao toh answer hamesha 1 kam aayega.",
                tip="Confirm karo ki length `right - left + 1` calculate ho rahi hai, aur `left` increment karne se PEHLE update ho rahi hai.",
            )
        return LineDoubtResponse(
            start_line=start_line,
            end_line=end_line,
            topic_tag="Window Length Formula",
            explanation="With inclusive 0-based pointers `left` and `right`, the subarray length is `right - left + 1`. Missing `+ 1` causes an off-by-one Wrong Answer.",
            tip="Update `ans = min(ans, right - left + 1)` BEFORE incrementing `left`.",
        )

    if "return" in lowered or "0" in lowered or "inf" in lowered or "max_value" in lowered or "int_max" in lowered:
        if ui_lang == "hinglish":
            return LineDoubtResponse(
                start_line=start_line,
                end_line=end_line,
                topic_tag="No-Subarray Fallback",
                explanation="Jab poore array ka sum bhi `target` se kam ho (jaise `target=11, nums=[1,1,1,1,1,1]`), toh `ans` kabhi update nahi hota. Return karte waqt check karo ki agar `ans` sentinel (`n + 1` / `INT_MAX`) par hai toh `0` return ho.",
                tip="Return statement mein sentinel check (`0 if ans > len(nums) else ans`) lagao.",
            )
        return LineDoubtResponse(
            start_line=start_line,
            end_line=end_line,
            topic_tag="No-Subarray Fallback",
            explanation="If the total array sum is less than `target`, `ans` stays at its initial sentinel (`n + 1` or `INT_MAX`). You must return `0` in that case.",
            tip="Guard the return: `ans > n ? 0 : ans`.",
        )

    if "while" in lowered or "left" in lowered:
        if ui_lang == "hinglish":
            return LineDoubtResponse(
                start_line=start_line,
                end_line=end_line,
                topic_tag="Two-Pointer Shrinking",
                explanation="Har element max 1 baar `right` se add hota hai aur max 1 baar `left` se subtract hota hai — isliye nested `while` hone ke bawajood total complexity O(n) rehti hai, O(n^2) nahi!",
                tip="Ensure karo ki pehle `minLen` update ho, phir `sum -= nums[left]`, aur phir `left++`.",
            )
        return LineDoubtResponse(
            start_line=start_line,
            end_line=end_line,
            topic_tag="Two-Pointer Shrinking",
            explanation="Even though there is a `while` inside `for`, each element is added once by `right` and removed at most once by `left`, keeping total time O(n).",
            tip="Order inside `while`: update `minLen` -> subtract `nums[left]` -> increment `left`.",
        )

    if ui_lang == "hinglish":
        return LineDoubtResponse(
            start_line=start_line,
            end_line=end_line,
            topic_tag="Sliding Window Check",
            explanation=f"Lines {start_line}-{end_line} ({language}) mein check karo ki window sum positive elements ki wajah se monotonic hai: expand karne par sum badhta hai aur shrink karne par ghatta hai.",
            tip="Dry-run stepper se apna `left`, `right` aur `window_sum` step-by-step compare karo.",
        )
    return LineDoubtResponse(
        start_line=start_line,
        end_line=end_line,
        topic_tag="Sliding Window Check",
        explanation=f"On lines {start_line}-{end_line} ({language}), verify that your window maintains `sum` accurately as `right` expands and `left` shrinks.",
        tip="Use the Dry-Run Stepper to compare your pointer states step by step.",
    )


def _detect_python_loop_pattern(source_code: str) -> Literal["sliding_window", "brute_force", "other"]:
    try:
        tree = ast.parse(source_code)
    except SyntaxError:
        return "other"

    max_for_depth = 0
    has_while_inside_for = False

    def walk(node: ast.AST, for_depth: int, inside_for: bool) -> None:
        nonlocal max_for_depth, has_while_inside_for
        if isinstance(node, ast.For):
            next_depth = for_depth + 1
            max_for_depth = max(max_for_depth, next_depth)
            for child in ast.iter_child_nodes(node):
                walk(child, next_depth, True)
            return
        if isinstance(node, ast.While):
            if inside_for:
                has_while_inside_for = True
            for child in ast.iter_child_nodes(node):
                walk(child, for_depth, inside_for)
            return
        for child in ast.iter_child_nodes(node):
            walk(child, for_depth, inside_for)

    walk(tree, 0, False)
    if max_for_depth >= 2:
        return "brute_force"
    if max_for_depth == 1 and has_while_inside_for:
        return "sliding_window"
    return "other"


def _detect_brace_lang_pattern(source_code: str) -> Literal["sliding_window", "brute_force", "other"]:
    # Lightweight heuristic for C++, Java, JavaScript
    for_count = len(re.findall(r"\bfor\s*\(", source_code))
    while_count = len(re.findall(r"\bwhile\s*\(", source_code))
    if for_count >= 2:
        return "brute_force"
    if for_count >= 1 and while_count >= 1:
        return "sliding_window"
    return "other"


def analyze_accepted_submission(
    problem_slug: str,
    language: SupportedLanguage,
    source_code: str,
    ui_lang: UiLang = "en",
) -> ApproachReviewResponse:
    """Analyze an Accepted solution's complexity, trade-offs, and optimal path."""
    if problem_slug != "minimum-size-subarray-sum":
        return ApproachReviewResponse(
            detected_approach="Accepted Solution",
            time_complexity="Depends on implementation",
            space_complexity="Depends on implementation",
            summary="Your solution passed all verified test cases.",
            tradeoffs="Check constraints to confirm optimal asymptotic complexity.",
            better_approach="Review if redundant work can be eliminated.",
        )

    pattern = (
        _detect_python_loop_pattern(source_code)
        if language == "python"
        else _detect_brace_lang_pattern(source_code)
    )

    if pattern == "brute_force":
        if ui_lang == "hinglish":
            return ApproachReviewResponse(
                detected_approach="Nested Loop Brute Force",
                time_complexity="O(n^2)",
                space_complexity="O(1)",
                summary="Tumhara code har starting index se subarray check kar raha hai. Chhote inputs par pass hua, par constraints `n <= 10^5` par TLE de sakta hai.",
                tradeoffs="Implement karna simple hai aur O(1) space leta hai, par har step par pichla sum dobara compute hota hai.",
                better_approach="Sliding Window (O(n) time, O(1) space): kyunki saare numbers positive hain, `sum >= target` milte hi `left` pointer aage badhao — har element sirf 2 baar visit hota hai.",
            )
        return ApproachReviewResponse(
            detected_approach="Nested Loop Brute Force",
            time_complexity="O(n^2)",
            space_complexity="O(1)",
            summary="Your solution checks subarrays using nested `for` loops. It passed these tests, but on `n = 10^5` it risks Time Limit Exceeded.",
            tradeoffs="Simple to reason about with O(1) space, at the cost of quadratic runtime.",
            better_approach="Use Sliding Window (O(n) time, O(1) space): since all elements are positive, shrink `left` monotonically whenever `sum >= target`.",
        )

    if pattern == "sliding_window":
        if ui_lang == "hinglish":
            return ApproachReviewResponse(
                detected_approach="Optimal Sliding Window (Two Pointers)",
                time_complexity="O(n)",
                space_complexity="O(1)",
                summary="Bahut badhiya! Tumne single-pass `for` + monotonic `while` shrink use kiya — `10^5` constraints ke liye yeh optimal hai.",
                tradeoffs="Sirf O(1) extra space aur linear time leta hai. Crucial assumption: yeh sirf tab kaam karta hai jab saare numbers positive hon (negative numbers par monotonicity toot jati hai!).",
                better_approach="Yehi optimal O(n) approach hai! Interview follow-up ke liye ab Interview Twist try karo — dekho negative numbers aane par yeh code kahan break hota hai.",
            )
        return ApproachReviewResponse(
            detected_approach="Optimal Sliding Window (Two Pointers)",
            time_complexity="O(n)",
            space_complexity="O(1)",
            summary="Great job! You used a single pass with a monotonic `while` shrink, which scales cleanly to `n = 10^5`.",
            tradeoffs="Optimal O(n) time and O(1) space. Key assumption: relies on all array values being positive so shrinking strictly decreases the sum.",
            better_approach="Already optimal for positive integers! Try the Interview Twist next to see what breaks when negative numbers are introduced.",
        )

    if ui_lang == "hinglish":
        return ApproachReviewResponse(
            detected_approach="Valid Accepted Approach",
            time_complexity="O(n) or O(n log n)",
            space_complexity="O(1) or O(n)",
            summary="Tumhara code saare verified test cases pass kar gaya hai.",
            tradeoffs="Agar prefix-sum + binary search (O(n log n), O(n) space) use kiya hai toh sorted prefix sum chahiye.",
            better_approach="Positive integers ke liye Two-Pointer Sliding Window O(n) time aur O(1) space mein sabse fast aur clean hota hai.",
        )
    return ApproachReviewResponse(
        detected_approach="Valid Accepted Approach",
        time_complexity="O(n) or O(n log n)",
        space_complexity="O(1) or O(n)",
        summary="Your submission passed all verified test cases.",
        tradeoffs="If using prefix sums + binary search, it takes O(n log n) time and O(n) extra space.",
        better_approach="For positive integers, Sliding Window achieves optimal O(n) time with O(1) space.",
    )
