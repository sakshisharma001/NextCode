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
    """Return curated step-by-step dry run trace for verified problems."""
    if problem_slug == "minimum-size-subarray-sum":
        if "11" in failing_input and "1, 1, 1" in failing_input:
            steps_data = [
                (0, 0, 2, "0 (none)", "Expand right=0: sum=2 < 11, keep expanding.", "right=0 badhaya: sum=2 < 11, abhi expand karte raho."),
                (0, 5, 6, "0 (none)", "Reached end with total sum=6 < 11; while(sum>=11) never triggers.", "End tak pahunche, total sum=6 < 11; shrink loop kabhi nahi chala."),
                (0, 5, 6, "0", "No valid subarray exists -> return 0 (do not return INF/n+1!).", "Koi valid subarray nahi mila -> 0 return karo (INF ya n+1 mat return karna!)."),
            ]
        else:
            steps_data = [
                (0, 0, 2, "INF", "Expand right=0 (val=2): window=[2], sum=2 < 7.", "right=0 (val=2) add kiya: window=[2], sum=2 < 7."),
                (0, 1, 5, "INF", "Expand right=1 (val=3): window=[2,3], sum=5 < 7.", "right=1 (val=3) add kiya: window=[2,3], sum=5 < 7."),
                (0, 2, 6, "INF", "Expand right=2 (val=1): window=[2,3,1], sum=6 < 7.", "right=2 (val=1) add kiya: window=[2,3,1], sum=6 < 7."),
                (0, 3, 8, "4", "Expand right=3 (val=2): sum=8 >= 7! Record len=4, shrink left=0 -> sum=6.", "right=3 (val=2) par sum=8 >= 7! len=4 record karo, left=0 hatao -> sum=6."),
                (1, 4, 10, "3 -> 2", "Expand right=4 (val=4): sum=10 >= 7! Shrink left=1 (len=3), left=2 (sum=6 < 7).", "right=4 (val=4) par sum=10 >= 7! While loop se left=1 aur left=2 shrink karo."),
                (3, 5, 9, "2", "Expand right=5 (val=3): sum=9 >= 7! Shrink to [4,3] -> minimal length = 2!", "right=5 (val=3) par sum=9 >= 7! Shrink karke [4,3] milta hai — minimal length = 2!"),
            ]
    elif problem_slug == "two-sum":
        steps_data = [
            (0, 0, 3, "seen={}", "i=0, nums[0]=3: complement = 6-3 = 3 not in seen -> store seen[3]=0.", "i=0 par nums[0]=3: complement 3 map mein nahi hai -> seen[3]=0 save karo."),
            (0, 1, 2, "seen={3:0}", "i=1, nums[1]=2: complement = 6-2 = 4 not in seen -> store seen[2]=1.", "i=1 par nums[1]=2: complement 4 map mein nahi hai -> seen[2]=1 save karo."),
            (1, 2, 4, "[1, 2]", "i=2, nums[2]=4: complement = 6-4 = 2 FOUND at index 1 -> return [1, 2]!", "i=2 par nums[2]=4: complement 2 index 1 par mil gaya -> [1, 2] return karo!"),
        ]
    elif problem_slug == "best-time-to-buy-and-sell-stock":
        steps_data = [
            (0, 0, 7, "0", "Day 0: price=7 -> minPrice=7, profit=0.", "Day 0: price=7 -> minPrice=7, maxProfit=0."),
            (1, 1, 1, "0", "Day 1: price=1 < 7 -> update minPrice=1.", "Day 1: price=1 < 7 -> naya minPrice=1 set karo."),
            (1, 4, 6, "5", "Day 4: price=6 -> profit = 6 - 1 = 5 (best!).", "Day 4: price=6 -> profit = 6 - 1 = 5 (best!)."),
        ]
    elif problem_slug == "binary-search":
        steps_data = [
            (0, 5, 2, "mid=2 (3)", "nums=[ -1,0,3,5,9,12 ], target=9: mid=2 -> 3 < 9 -> move left = mid + 1 = 3.", "mid=2 par 3 < 9 hai -> left = mid + 1 = 3 karo."),
            (3, 5, 4, "mid=4 (9)", "left=3, right=5 -> mid=4 -> nums[4]=9 == target -> return 4!", "left=3, right=5 -> mid=4 par 9 mil gaya -> index 4 return karo!"),
        ]
    elif problem_slug == "valid-parentheses":
        steps_data = [
            (0, 0, 1, "stack=['(']", "See '(': push onto stack.", "'(' aaya: stack mein push karo."),
            (0, 1, 0, "mismatch", "See ']': top is '(' != '[' -> return false immediately.", "']' aaya par stack top '(' hai (match '[' hona chahiye) -> false return karo."),
        ]
    elif problem_slug == "climbing-stairs":
        steps_data = [
            (1, 2, 2, "dp=[1,2]", "Base cases: ways(1)=1, ways(2)=2.", "Base cases: ways(1)=1, ways(2)=2."),
            (2, 3, 3, "ways=3", "ways(3) = ways(2) + ways(1) = 2 + 1 = 3.", "ways(3) = ways(2) + ways(1) = 2 + 1 = 3."),
        ]
    else:
        steps_data = [
            (0, 0, 1, "DFS", "Visit each unvisited '1', increment islands++, and flood-fill neighbors to '0'.", "Har unvisited '1' par islands++ karo aur 4-direction DFS/BFS se '0' mark karo."),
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

    if problem_slug == "minimum-size-subarray-sum":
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
                    explanation="Jab poore array ka sum bhi `target` se kam ho, toh `ans` sentinel (`n + 1` / `INT_MAX`) par hi rehta hai. Return par check karo ki sentinel ho toh `0` return ho.",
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
                    explanation="Har element max 1 baar `right` se add hota hai aur max 1 baar `left` se subtract hota hai — isliye nested `while` hone ke bawajood total complexity O(n) rehti hai!",
                    tip="Order inside `while`: update `minLen` -> subtract `nums[left]` -> increment `left`.",
                )
            return LineDoubtResponse(
                start_line=start_line,
                end_line=end_line,
                topic_tag="Two-Pointer Shrinking",
                explanation="Even though there is a `while` inside `for`, each element is added once by `right` and removed at most once by `left`, keeping total time O(n).",
                tip="Order inside `while`: update `minLen` -> subtract `nums[left]` -> increment `left`.",
            )

    problem_hints = {
        "two-sum": (
            "Hash Map Lookup",
            "Check `complement = target - nums[i]` in your map BEFORE inserting `nums[i]`, so you never pair an element with itself (like `3 + 3 = 6` when `3` appears once).",
            "Pehle map mein `target - nums[i]` check karo, phir `seen[nums[i]] = i` store karo — isse same index do baar reuse nahi hota.",
            "Ensure `seen[complement] != i`.",
        ),
        "best-time-to-buy-and-sell-stock": (
            "Running Minimum",
            "Track `min_price` seen up to day `i`, and update `max_profit = max(max_profit, price - min_price)`. Never sell before buying!",
            "Har day tak ka `min_price` track karo aur `price - min_price` se `max_profit` update karo.",
            "Initialize `min_price = prices[0]` and `max_profit = 0`.",
        ),
        "valid-parentheses": (
            "Stack Matching",
            "Push opening brackets; on a closing bracket, check `stack` is non-empty AND top matches. At the end, return `len(stack) == 0`.",
            "Opening bracket push karo; closing par pehle check karo ki stack empty toh nahi aur top match karta hai. End mein `stack` empty hona chahiye.",
            "Check `if not stack:` before popping, and `return not stack` at the end.",
        ),
        "binary-search": (
            "Binary Search Bounds",
            "Use `while left <= right` and compute `mid = left + (right - left) // 2` to avoid integer overflow in C++/Java.",
            "`while left <= right` use karo aur C++/Java mein overflow bachane ke liye `left + (right - left) / 2` likho.",
            "Move `left = mid + 1` or `right = mid - 1` so the loop always terminates.",
        ),
        "number-of-islands": (
            "Grid Flood Fill",
            "Mark `grid[r][c] = '0'` immediately when entering DFS/BFS so you don't visit the same cell twice or infinite loop.",
            "Cell visit karte hi `grid[r][c] = '0'` mark kar do taaki infinite loop na ho.",
            "Always check row/col bounds `0 <= r < m` and `0 <= c < n` first.",
        ),
        "climbing-stairs": (
            "1D DP Transition",
            "Ways to reach step `i` equals `ways(i - 1) + ways(i - 2)`. You only need the last two variables (`O(1)` space).",
            "Step `i` par aane ke ways `ways(i-1) + ways(i-2)` hote hain — sirf 2 variables mein `O(1)` space mein ho jata hai.",
            "Check base cases `n == 1 -> 1` and `n == 2 -> 2`.",
        ),
    }

    if problem_slug in problem_hints:
        tag, en_exp, hi_exp, tip = problem_hints[problem_slug]
        return LineDoubtResponse(
            start_line=start_line,
            end_line=end_line,
            topic_tag=tag,
            explanation=hi_exp if ui_lang == "hinglish" else en_exp,
            tip=tip,
        )

    return LineDoubtResponse(
        start_line=start_line,
        end_line=end_line,
        topic_tag="Code Check",
        explanation=(
            f"Lines {start_line}-{end_line} ({language}) mein loop bounds aur edge cases check karo."
            if ui_lang == "hinglish"
            else f"On lines {start_line}-{end_line} ({language}), verify your loop invariants and boundary conditions."
        ),
        tip="Run the Dry-Run Stepper to inspect each variable update.",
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
    pattern = (
        _detect_python_loop_pattern(source_code)
        if language == "python"
        else _detect_brace_lang_pattern(source_code)
    )

    if problem_slug == "minimum-size-subarray-sum":
        if pattern == "brute_force":
            if ui_lang == "hinglish":
                return ApproachReviewResponse(
                    detected_approach="Nested Loop Brute Force",
                    time_complexity="O(n^2)",
                    space_complexity="O(1)",
                    summary="Tumhara code har starting index se subarray check kar raha hai. Chhote inputs par pass hua, par `n <= 10^5` par TLE de sakta hai.",
                    tradeoffs="Implement karna simple hai aur O(1) space leta hai, par har step par pichla sum dobara compute hota hai.",
                    better_approach="Sliding Window (O(n) time, O(1) space): positive numbers par `sum >= target` milte hi `left` aage badhao.",
                )
            return ApproachReviewResponse(
                detected_approach="Nested Loop Brute Force",
                time_complexity="O(n^2)",
                space_complexity="O(1)",
                summary="Your solution checks subarrays using nested `for` loops. On `n = 10^5` this risks Time Limit Exceeded.",
                tradeoffs="Simple with O(1) space, at the cost of quadratic runtime.",
                better_approach="Use Sliding Window (O(n) time, O(1) space): shrink `left` monotonically whenever `sum >= target`.",
            )

        if pattern == "sliding_window":
            if ui_lang == "hinglish":
                return ApproachReviewResponse(
                    detected_approach="Optimal Sliding Window (Two Pointers)",
                    time_complexity="O(n)",
                    space_complexity="O(1)",
                    summary="Bahut badhiya! Tumne single-pass `for` + monotonic `while` shrink use kiya — `10^5` constraints ke liye yeh optimal hai.",
                    tradeoffs="Sirf O(1) space aur linear time. Crucial assumption: yeh sirf positive numbers par kaam karta hai.",
                    better_approach="Yehi optimal O(n) approach hai! Ab Interview Twist tab mein negative numbers case try karo.",
                )
            return ApproachReviewResponse(
                detected_approach="Optimal Sliding Window (Two Pointers)",
                time_complexity="O(n)",
                space_complexity="O(1)",
                summary="Great job! Single-pass with monotonic `while` shrink scales cleanly to `n = 10^5`.",
                tradeoffs="Optimal O(n) time and O(1) space. Relies on all array values being positive.",
                better_approach="Already optimal! Try the Interview Twist next to see what breaks with negative values.",
            )

    if problem_slug == "two-sum":
        if pattern == "brute_force":
            return ApproachReviewResponse(
                detected_approach="Nested Loop Pair Scan",
                time_complexity="O(n^2)",
                space_complexity="O(1)",
                summary="Nested loops check every pair in O(n^2)." if ui_lang == "en" else "Nested loop se har pair check ho raha hai (O(n^2)).",
                tradeoffs="O(1) extra space, slower on large arrays.",
                better_approach="Use a Hash Map to achieve O(n) time with O(n) space.",
            )
        return ApproachReviewResponse(
            detected_approach="Hash Map Complement Lookup",
            time_complexity="O(n)",
            space_complexity="O(n)",
            summary="Optimal single-pass hash map lookup!" if ui_lang == "en" else "Optimal single-pass Hash Map solution!",
            tradeoffs="Trades O(n) extra memory to cut lookup time from O(n) to O(1).",
            better_approach="Already optimal for unsorted arrays! Try Twist 2 for duplicate-index edge cases.",
        )

    optimal_cards = {
        "best-time-to-buy-and-sell-stock": ("Greedy Single-Pass", "O(n)", "O(1)", "Tracks running minimum price and max profit in one scan."),
        "valid-parentheses": ("Stack Matching", "O(n)", "O(n)", "Uses LIFO stack to match innermost brackets first."),
        "binary-search": ("Binary Search", "O(log n)", "O(1)", "Halves the search interval on each comparison."),
        "number-of-islands": ("DFS / BFS Flood Fill", "O(m * n)", "O(m * n)", "Visits each grid cell at most once across components."),
        "climbing-stairs": ("1D Dynamic Programming", "O(n)", "O(1) or O(n)", "Computes Fibonacci recurrence bottom-up."),
    }
    if problem_slug in optimal_cards:
        name, tc, sc, desc = optimal_cards[problem_slug]
        return ApproachReviewResponse(
            detected_approach=name,
            time_complexity=tc,
            space_complexity=sc,
            summary=desc,
            tradeoffs="Clean optimal asymptotic complexity for the given constraints.",
            better_approach="Try the Interview Twist tab to test edge-case adaptation!",
        )

    return ApproachReviewResponse(
        detected_approach="Accepted Solution",
        time_complexity="Optimal / Valid",
        space_complexity="O(1) - O(n)",
        summary="Your solution passed all verified test cases.",
        tradeoffs="Verify edge constraints before interviews.",
        better_approach="Try the Interview Twist tab next.",
    )
