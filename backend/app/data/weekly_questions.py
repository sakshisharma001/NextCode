from dataclasses import dataclass


@dataclass(frozen=True)
class WeeklyQuestionSpec:
    question_id: str
    problem_slug: str
    problem_title: str
    topic: str
    difficulty: str
    kind: str
    prompt: str
    options: tuple[str, ...]
    correct_option: str
    explanation: str


WEEKLY_QUESTION_BANK: tuple[WeeklyQuestionSpec, ...] = (
    WeeklyQuestionSpec(
        question_id="mss-pattern",
        problem_slug="minimum-size-subarray-sum",
        problem_title="Minimum Size Subarray Sum",
        topic="Sliding Window",
        difficulty="Medium",
        kind="Pattern Transfer",
        prompt=(
            "A cloud monitor records positive bandwidth spikes per second in spikes[]. "
            "You must find the shortest contiguous burst whose total traffic is >= threshold. "
            "Which O(n) technique solves this cleanly?"
        ),
        options=(
            "Sliding Window (Two Pointers)",
            "0/1 Knapsack DP",
            "Dijkstra Shortest Path",
            "Disjoint Set Union (DSU)",
        ),
        correct_option="Sliding Window (Two Pointers)",
        explanation=(
            "Since all spikes are positive, expanding right increases sum monotonically and "
            "shrinking left decreases it monotonically, giving O(n) time and O(1) space."
        ),
    ),
    WeeklyQuestionSpec(
        question_id="mss-constraint",
        problem_slug="minimum-size-subarray-sum",
        problem_title="Minimum Size Subarray Sum",
        topic="Sliding Window",
        difficulty="Medium",
        kind="Constraint Twist",
        prompt=(
            "If nums[] can now contain negative numbers (e.g. target=4, nums=[-2, 5]), why does "
            "standard Sliding Window fail?"
        ),
        options=(
            "Shrinking left may skip a valid suffix because negative elements make prefix sums non-monotonic",
            "Two pointers always require sorted input arrays",
            "Integer overflow happens whenever negative numbers exist",
            "Sliding window can only compute maximum sum, never minimum length",
        ),
        correct_option=(
            "Shrinking left may skip a valid suffix because negative elements make prefix sums non-monotonic"
        ),
        explanation=(
            "With negative values, extending right can decrease the sum and shrinking left can "
            "increase it; you need Prefix Sums + Monotonic Deque in O(n)."
        ),
    ),
    WeeklyQuestionSpec(
        question_id="twosum-pattern",
        problem_slug="two-sum",
        problem_title="Two Sum",
        topic="Arrays & Hashing",
        difficulty="Easy",
        kind="Pattern Transfer",
        prompt=(
            "You have unsorted microservice response times and an exact SLA target. "
            "What achieves O(n) expected time to return two distinct service indices?"
        ),
        options=(
            "Single-pass Hash Map checking complement (target - x)",
            "Sort in place and return original indices via Binary Search",
            "Monotonic Stack scanning left to right",
            "Breadth-First Search over pairs",
        ),
        correct_option="Single-pass Hash Map checking complement (target - x)",
        explanation=(
            "A Hash Map stores value -> index for seen items and finds (target - nums[i]) "
            "in O(1) average time without losing original indices."
        ),
    ),
    WeeklyQuestionSpec(
        question_id="twosum-constraint",
        problem_slug="two-sum",
        problem_title="Two Sum",
        topic="Arrays & Hashing",
        difficulty="Easy",
        kind="Edge Case Check",
        prompt=(
            "On nums = [3, 2, 4], target = 6, if you build a value->index map first and forget "
            "`i != seen[target - nums[i]]`, what bug occurs?"
        ),
        options=(
            "Index 0 pairs with itself (3 + 3 = 6) returning [0, 0]",
            "Index out of bounds exception",
            "Infinite loop in map lookup",
            "The algorithm misses [1, 2] because 2 and 4 are even",
        ),
        correct_option="Index 0 pairs with itself (3 + 3 = 6) returning [0, 0]",
        explanation=(
            "The problem requires two distinct elements; checking before inserting in one pass "
            "(or verifying idx != i) prevents reusing index 0."
        ),
    ),
    WeeklyQuestionSpec(
        question_id="stock-pattern",
        problem_slug="best-time-to-buy-and-sell-stock",
        problem_title="Best Time to Buy and Sell Stock",
        topic="Greedy / Arrays",
        difficulty="Easy",
        kind="Pattern Transfer",
        prompt=(
            "Given daily elevation readings along a one-way hike, find the highest uphill climb "
            "from an earlier checkpoint to a later one in O(n) time and O(1) space."
        ),
        options=(
            "Track running minimum seen so far and maximize (current - min_so_far)",
            "Sort checkpoints and subtract min from max",
            "Run Floyd-Warshall across checkpoints",
            "Maintain a max-heap of all elements",
        ),
        correct_option="Track running minimum seen so far and maximize (current - min_so_far)",
        explanation=(
            "Sorting breaks the buy-before-sell order; tracking min_so_far preserves chronological "
            "order in a single O(n) scan."
        ),
    ),
    WeeklyQuestionSpec(
        question_id="stock-constraint",
        problem_slug="best-time-to-buy-and-sell-stock",
        problem_title="Best Time to Buy and Sell Stock",
        topic="Greedy / Arrays",
        difficulty="Easy",
        kind="Constraint Twist",
        prompt=(
            "If you are allowed unlimited buy/sell transactions (Stock II) on prices=[1, 5, 3, 6], "
            "what does single-pass minPrice/maxProfit return vs true optimal?"
        ),
        options=(
            "Single-pass returns 5 (1->6), whereas unlimited transactions earns 7 (1->5 and 3->6)",
            "Both return 7",
            "Single-pass returns 7 and unlimited returns 5",
            "Unlimited transactions returns 0",
        ),
        correct_option=(
            "Single-pass returns 5 (1->6), whereas unlimited transactions earns 7 (1->5 and 3->6)"
        ),
        explanation=(
            "With multiple transactions, summing every positive day-to-day gain (5-1) + (6-3) = 7 "
            "beats holding across the dip."
        ),
    ),
    WeeklyQuestionSpec(
        question_id="paren-pattern",
        problem_slug="valid-parentheses",
        problem_title="Valid Parentheses",
        topic="Stack",
        difficulty="Easy",
        kind="Pattern Transfer",
        prompt=(
            "An XML parser checks nested tags like <a><b></b></a> where inner tags must close "
            "before outer tags. Which data structure validates nesting in O(n)?"
        ),
        options=(
            "Stack (LIFO)",
            "Queue (FIFO)",
            "Min-Heap",
            "Adjacency Matrix",
        ),
        correct_option="Stack (LIFO)",
        explanation=(
            "The most recently opened bracket/tag must match the next closing bracket/tag — classic "
            "Last-In-First-Out behavior."
        ),
    ),
    WeeklyQuestionSpec(
        question_id="paren-constraint",
        problem_slug="valid-parentheses",
        problem_title="Valid Parentheses",
        topic="Stack",
        difficulty="Easy",
        kind="Edge Case Check",
        prompt=(
            "When validating multi-type brackets '([)]', why does a single integer balance counter "
            "fail while a Stack succeeds?"
        ),
        options=(
            "A counter tracks counts (+1/-1) but ignores interleaved mismatched bracket order",
            "A counter runs in O(n^2) time",
            "A stack takes O(1) worst-case space for any input",
            "A counter cannot count '(' and ')'",
        ),
        correct_option="A counter tracks counts (+1/-1) but ignores interleaved mismatched bracket order",
        explanation=(
            "In '([)]', counts of '(' and '[' balance to 0, yet ')' closes '[' out of order; "
            "a stack catches the top mismatch immediately."
        ),
    ),
    WeeklyQuestionSpec(
        question_id="bs-pattern",
        problem_slug="binary-search",
        problem_title="Binary Search",
        topic="Binary Search",
        difficulty="Easy",
        kind="Pattern Transfer",
        prompt=(
            "A CI pipeline has commits 1..n where every commit after the first bug fails tests. "
            "How do you locate the exact first broken commit in O(log n) builds?"
        ),
        options=(
            "Binary Search on the monotonic Pass/Fail predicate",
            "Linear scan from commit n down to 1",
            "Hash table of commit messages",
            "Depth-First Search",
        ),
        correct_option="Binary Search on the monotonic Pass/Fail predicate",
        explanation=(
            "Pass..Pass..Fail..Fail is monotonic, so halving the search space on `mid` locates the "
            "boundary in O(log n)."
        ),
    ),
    WeeklyQuestionSpec(
        question_id="bs-constraint",
        problem_slug="binary-search",
        problem_title="Binary Search",
        topic="Binary Search",
        difficulty="Easy",
        kind="Constraint Twist",
        prompt=(
            "On rotated sorted array [4, 5, 6, 1, 2] searching target=1, what breaks standard "
            "Binary Search `if nums[mid] > target: right = mid - 1`?"
        ),
        options=(
            "At mid=2 (value 6 > 1), it wrongly discards the right half containing pivot and target 1",
            "mid overflows 64-bit integers",
            "Binary search cannot run on odd-length arrays",
            "Pivot rotation changes time complexity to O(n log n)",
        ),
        correct_option=(
            "At mid=2 (value 6 > 1), it wrongly discards the right half containing pivot and target 1"
        ),
        explanation=(
            "In a rotated array, you must first identify which half [left..mid] or [mid..right] is "
            "strictly sorted before discarding half the range."
        ),
    ),
    WeeklyQuestionSpec(
        question_id="islands-pattern",
        problem_slug="number-of-islands",
        problem_title="Number of Islands",
        topic="Graphs / BFS / DFS",
        difficulty="Medium",
        kind="Pattern Transfer",
        prompt=(
            "Given an m x n grid of active ('1') and offline ('0') servers connected 4-directionally, "
            "how do you count independent clusters in O(m * n)?"
        ),
        options=(
            "BFS / DFS Flood Fill marking each visited '1' cluster",
            "Standard 1D Binary Search on rows",
            "Sliding Window across columns",
            "Kruskal MST on sorted weights",
        ),
        correct_option="BFS / DFS Flood Fill marking each visited '1' cluster",
        explanation=(
            "Each unvisited '1' launches a BFS/DFS flood fill that marks its entire connected component, "
            "counting components in O(m * n)."
        ),
    ),
    WeeklyQuestionSpec(
        question_id="islands-constraint",
        problem_slug="number-of-islands",
        problem_title="Number of Islands",
        topic="Graphs / BFS / DFS",
        difficulty="Medium",
        kind="Constraint Twist",
        prompt=(
            "If cells turn from '0' to '1' dynamically in a live stream of Q updates, what replaces "
            "re-running full grid DFS every update?"
        ),
        options=(
            "Disjoint Set Union (Union-Find) merging adjacent active cells in ~O(alpha(mn)) per update",
            "Sorting coordinates after every update",
            "2-Pointer scan of grid diagonal",
            "Fibonacci DP",
        ),
        correct_option=(
            "Disjoint Set Union (Union-Find) merging adjacent active cells in ~O(alpha(mn)) per update"
        ),
        explanation=(
            "Union-Find maintains connected components incrementally and merges up to 4 neighbors on "
            "each land addition."
        ),
    ),
    WeeklyQuestionSpec(
        question_id="stairs-pattern",
        problem_slug="climbing-stairs",
        problem_title="Climbing Stairs",
        topic="Dynamic Programming",
        difficulty="Easy",
        kind="Pattern Transfer",
        prompt=(
            "A encoder packs data using 1-byte or 2-byte frames. How many distinct encodings build a "
            "message of total length n in O(n) time and O(1) space?"
        ),
        options=(
            "Bottom-up 1D DP / Fibonacci rolling variables (dp[i] = dp[i-1] + dp[i-2])",
            "Plain recursion without memoization",
            "Dijkstra Shortest Path",
            "Monotonic Queue",
        ),
        correct_option="Bottom-up 1D DP / Fibonacci rolling variables (dp[i] = dp[i-1] + dp[i-2])",
        explanation=(
            "Ways to reach n only depend on n-1 and n-2, reducing state storage to two variables in O(1) space."
        ),
    ),
    WeeklyQuestionSpec(
        question_id="stairs-constraint",
        problem_slug="climbing-stairs",
        problem_title="Climbing Stairs",
        topic="Dynamic Programming",
        difficulty="Easy",
        kind="Constraint Twist",
        prompt=(
            "If each step i has a toll cost[i] and certain steps are forbidden, what changes in the DP transition?"
        ),
        options=(
            "Replace counting `+` with `min(dp[i-1], dp[i-2]) + cost[i]` and skip forbidden steps as INF",
            "Closed-form Fibonacci stays identical",
            "Switch to BFS because DP cannot minimize sums",
            "Sort cost[] in ascending order first",
        ),
        correct_option=(
            "Replace counting `+` with `min(dp[i-1], dp[i-2]) + cost[i]` and skip forbidden steps as INF"
        ),
        explanation=(
            "Changing from counting ways to minimum cost with blocked states changes the recurrence "
            "operator from addition to min-cost relaxation."
        ),
    ),
)
