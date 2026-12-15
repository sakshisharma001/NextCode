from dataclasses import dataclass
from typing import Literal

SupportedLanguage = Literal["cpp", "java", "python", "javascript"]


@dataclass(frozen=True)
class ProblemTestCase:
    stdin: str
    expected_output: str
    display_input: str
    is_sample: bool = False


@dataclass(frozen=True)
class VerifiedProblem:
    slug: str
    title: str
    difficulty: str
    topic: str
    aliases: tuple[str, ...]
    statement: str
    constraints: tuple[str, ...]
    examples: tuple[dict[str, str], ...]
    starter_code: dict[SupportedLanguage, str]
    test_cases: tuple[ProblemTestCase, ...]


PROBLEM_BANK: dict[str, VerifiedProblem] = {
    "minimum-size-subarray-sum": VerifiedProblem(
        slug="minimum-size-subarray-sum",
        title="Minimum Size Subarray Sum",
        difficulty="Medium",
        topic="Sliding Window",
        aliases=(
            "minimum size subarray sum",
            "min size subarray sum",
            "shortest subarray with sum at least target",
        ),
        statement=(
            "Given an array of positive integers nums and a positive integer target, "
            "return the minimal length of a contiguous subarray whose sum is greater than "
            "or equal to target. If there is no such subarray, return 0 instead."
        ),
        constraints=(
            "1 <= target <= 10^9",
            "1 <= nums.length <= 10^5",
            "1 <= nums[i] <= 10^4",
        ),
        examples=(
            {
                "input": "target = 7, nums = [2, 3, 1, 2, 4, 3]",
                "output": "2",
                "explanation": "The subarray [4, 3] has the minimal length (2) under the problem constraint.",
            },
            {
                "input": "target = 4, nums = [1, 4, 4]",
                "output": "1",
                "explanation": "A single element [4] already satisfies sum >= 4.",
            },
            {
                "input": "target = 11, nums = [1, 1, 1, 1, 1, 1]",
                "output": "0",
                "explanation": "Total sum is 6 < 11, so no valid subarray exists.",
            },
        ),
        starter_code={
            "cpp": (
                "class Solution {\n"
                "public:\n"
                "    int minSubArrayLen(int target, vector<int>& nums) {\n"
                "        // Write your solution here\n"
                "        return 0;\n"
                "    }\n"
                "};\n"
            ),
            "java": (
                "class Solution {\n"
                "    public int minSubArrayLen(int target, int[] nums) {\n"
                "        // Write your solution here\n"
                "        return 0;\n"
                "    }\n"
                "}\n"
            ),
            "python": (
                "class Solution:\n"
                "    def minSubArrayLen(self, target: int, nums: list[int]) -> int:\n"
                "        # Write your solution here\n"
                "        return 0\n"
            ),
            "javascript": (
                "/**\n"
                " * @param {number} target\n"
                " * @param {number[]} nums\n"
                " * @return {number}\n"
                " */\n"
                "function minSubArrayLen(target, nums) {\n"
                "    // Write your solution here\n"
                "    return 0;\n"
                "}\n"
            ),
        },
        test_cases=(
            ProblemTestCase(
                stdin="7\n6\n2 3 1 2 4 3\n",
                expected_output="2",
                display_input="target = 7, nums = [2, 3, 1, 2, 4, 3]",
                is_sample=True,
            ),
            ProblemTestCase(
                stdin="4\n3\n1 4 4\n",
                expected_output="1",
                display_input="target = 4, nums = [1, 4, 4]",
                is_sample=True,
            ),
            ProblemTestCase(
                stdin="11\n6\n1 1 1 1 1 1\n",
                expected_output="0",
                display_input="target = 11, nums = [1, 1, 1, 1, 1, 1]",
                is_sample=True,
            ),
            ProblemTestCase(
                stdin="15\n5\n1 2 3 4 5\n",
                expected_output="5",
                display_input="target = 15, nums = [1, 2, 3, 4, 5]",
                is_sample=False,
            ),
            ProblemTestCase(
                stdin="5\n1\n5\n",
                expected_output="1",
                display_input="target = 5, nums = [5]",
                is_sample=False,
            ),
            ProblemTestCase(
                stdin="10\n5\n2 2 2 2 10\n",
                expected_output="1",
                display_input="target = 10, nums = [2, 2, 2, 2, 10]",
                is_sample=False,
            ),
        ),
    ),
    "two-sum": VerifiedProblem(
        slug="two-sum",
        title="Two Sum",
        difficulty="Easy",
        topic="Arrays",
        aliases=("two sum", "2 sum", "pair sum"),
        statement=(
            "Given an array of integers nums and an integer target, return indices of the two numbers "
            "such that they add up to target. You may not use the same element twice."
        ),
        constraints=(
            "2 <= nums.length <= 10^4",
            "-10^9 <= nums[i] <= 10^9",
            "Only one valid answer exists.",
        ),
        examples=(
            {
                "input": "nums = [2, 7, 11, 15], target = 9",
                "output": "0 1",
                "explanation": "nums[0] + nums[1] == 9, so return indices 0 and 1.",
            },
            {
                "input": "nums = [3, 2, 4], target = 6",
                "output": "1 2",
                "explanation": "nums[1] + nums[2] == 6.",
            },
        ),
        starter_code={
            "cpp": (
                "class Solution {\n"
                "public:\n"
                "    vector<int> twoSum(vector<int>& nums, int target) {\n"
                "        // Write your solution here\n"
                "        return {};\n"
                "    }\n"
                "};\n"
            ),
            "java": (
                "class Solution {\n"
                "    public int[] twoSum(int[] nums, int target) {\n"
                "        // Write your solution here\n"
                "        return new int[]{};\n"
                "    }\n"
                "}\n"
            ),
            "python": (
                "class Solution:\n"
                "    def twoSum(self, nums: list[int], target: int) -> list[int]:\n"
                "        # Write your solution here\n"
                "        return []\n"
            ),
            "javascript": (
                "/**\n"
                " * @param {number[]} nums\n"
                " * @param {number} target\n"
                " * @return {number[]}\n"
                " */\n"
                "function twoSum(nums, target) {\n"
                "    // Write your solution here\n"
                "    return [];\n"
                "}\n"
            ),
        },
        test_cases=(
            ProblemTestCase(
                stdin="9\n4\n2 7 11 15\n",
                expected_output="0 1",
                display_input="target = 9, nums = [2, 7, 11, 15]",
                is_sample=True,
            ),
            ProblemTestCase(
                stdin="6\n3\n3 2 4\n",
                expected_output="1 2",
                display_input="target = 6, nums = [3, 2, 4]",
                is_sample=True,
            ),
            ProblemTestCase(
                stdin="6\n2\n3 3\n",
                expected_output="0 1",
                display_input="target = 6, nums = [3, 3]",
                is_sample=False,
            ),
        ),
    ),
    "best-time-to-buy-and-sell-stock": VerifiedProblem(
        slug="best-time-to-buy-and-sell-stock",
        title="Best Time to Buy and Sell Stock",
        difficulty="Easy",
        topic="Arrays",
        aliases=("best time to buy and sell stock", "stock buy sell"),
        statement=(
            "You are given an array prices where prices[i] is the price of a given stock on day i. "
            "Choose a single day to buy one stock and a future day to sell it to maximize profit. "
            "Return the maximum profit (or 0 if no profit is possible)."
        ),
        constraints=(
            "1 <= prices.length <= 10^5",
            "0 <= prices[i] <= 10^4",
        ),
        examples=(
            {
                "input": "prices = [7, 1, 5, 3, 6, 4]",
                "output": "5",
                "explanation": "Buy on day 2 (price = 1) and sell on day 5 (price = 6), profit = 5.",
            },
            {
                "input": "prices = [7, 6, 4, 3, 1]",
                "output": "0",
                "explanation": "Prices only decrease, so max profit is 0.",
            },
        ),
        starter_code={
            "cpp": (
                "class Solution {\n"
                "public:\n"
                "    int maxProfit(vector<int>& prices) {\n"
                "        // Write your solution here\n"
                "        return 0;\n"
                "    }\n"
                "};\n"
            ),
            "java": (
                "class Solution {\n"
                "    public int maxProfit(int[] prices) {\n"
                "        // Write your solution here\n"
                "        return 0;\n"
                "    }\n"
                "}\n"
            ),
            "python": (
                "class Solution:\n"
                "    def maxProfit(self, prices: list[int]) -> int:\n"
                "        # Write your solution here\n"
                "        return 0\n"
            ),
            "javascript": (
                "/**\n"
                " * @param {number[]} prices\n"
                " * @return {number}\n"
                " */\n"
                "function maxProfit(prices) {\n"
                "    // Write your solution here\n"
                "    return 0;\n"
                "}\n"
            ),
        },
        test_cases=(
            ProblemTestCase(
                stdin="0\n6\n7 1 5 3 6 4\n",
                expected_output="5",
                display_input="prices = [7, 1, 5, 3, 6, 4]",
                is_sample=True,
            ),
            ProblemTestCase(
                stdin="0\n5\n7 6 4 3 1\n",
                expected_output="0",
                display_input="prices = [7, 6, 4, 3, 1]",
                is_sample=True,
            ),
            ProblemTestCase(
                stdin="0\n4\n1 5 3 6\n",
                expected_output="5",
                display_input="prices = [1, 5, 3, 6]",
                is_sample=False,
            ),
        ),
    ),
    "valid-parentheses": VerifiedProblem(
        slug="valid-parentheses",
        title="Valid Parentheses",
        difficulty="Easy",
        topic="Stack",
        aliases=("valid parentheses", "balanced parentheses", "balanced brackets"),
        statement=(
            "Given a string s containing just the characters '(', ')', '{', '}', '[' and ']', "
            "determine if the input string is valid. Open brackets must be closed by the same type "
            "of brackets in the correct order."
        ),
        constraints=("1 <= s.length <= 10^4", "s consists of parentheses only '()[]{}'"),
        examples=(
            {"input": 's = "()[]{}"', "output": "true", "explanation": "Every bracket closes in matching order."},
            {"input": 's = "(]"', "output": "false", "explanation": "Mismatched closing bracket type."},
        ),
        starter_code={
            "cpp": "class Solution {\npublic:\n    bool isValid(string s) {\n        return false;\n    }\n};\n",
            "java": "class Solution {\n    public boolean isValid(String s) {\n        return false;\n    }\n}\n",
            "python": "class Solution:\n    def isValid(self, s: str) -> bool:\n        return False\n",
            "javascript": "function isValid(s) {\n    return false;\n}\n",
        },
        test_cases=(
            ProblemTestCase(stdin="()[]{}\n", expected_output="true", display_input='s = "()[]{}"', is_sample=True),
            ProblemTestCase(stdin="(]\n", expected_output="false", display_input='s = "(]"', is_sample=True),
            ProblemTestCase(stdin="([)]\n", expected_output="false", display_input='s = "([)]"', is_sample=False),
        ),
    ),
    "binary-search": VerifiedProblem(
        slug="binary-search",
        title="Binary Search",
        difficulty="Easy",
        topic="Binary Search",
        aliases=("binary search",),
        statement=(
            "Given an array of integers nums sorted in ascending order and an integer target, "
            "write a function to search target in nums. If target exists, return its index; otherwise return -1."
        ),
        constraints=("1 <= nums.length <= 10^4", "All integers in nums are unique and sorted ascending"),
        examples=(
            {"input": "nums = [-1, 0, 3, 5, 9, 12], target = 9", "output": "4", "explanation": "9 exists at index 4."},
            {"input": "nums = [-1, 0, 3, 5, 9, 12], target = 2", "output": "-1", "explanation": "2 does not exist in nums."},
        ),
        starter_code={
            "cpp": "class Solution {\npublic:\n    int search(vector<int>& nums, int target) {\n        return -1;\n    }\n};\n",
            "java": "class Solution {\n    public int search(int[] nums, int target) {\n        return -1;\n    }\n}\n",
            "python": "class Solution:\n    def search(self, nums: list[int], target: int) -> int:\n        return -1\n",
            "javascript": "function search(nums, target) {\n    return -1;\n}\n",
        },
        test_cases=(
            ProblemTestCase(stdin="9\n6\n-1 0 3 5 9 12\n", expected_output="4", display_input="nums = [-1,0,3,5,9,12], target = 9", is_sample=True),
            ProblemTestCase(stdin="2\n6\n-1 0 3 5 9 12\n", expected_output="-1", display_input="nums = [-1,0,3,5,9,12], target = 2", is_sample=True),
            ProblemTestCase(stdin="5\n1\n5\n", expected_output="0", display_input="nums = [5], target = 5", is_sample=False),
        ),
    ),
    "number-of-islands": VerifiedProblem(
        slug="number-of-islands",
        title="Number of Islands",
        difficulty="Medium",
        topic="Graphs",
        aliases=("number of islands", "count islands"),
        statement=(
            "Given an m x n 2D binary grid representing a map of '1's (land) and '0's (water), "
            "return the number of islands connected horizontally or vertically."
        ),
        constraints=("1 <= m, n <= 300", "grid[i][j] is '0' or '1'"),
        examples=(
            {"input": "grid = [[1,1,0],[1,1,0],[0,0,1]]", "output": "2", "explanation": "Two disconnected land components."},
        ),
        starter_code={
            "cpp": "class Solution {\npublic:\n    int numIslands(vector<vector<char>>& grid) {\n        return 0;\n    }\n};\n",
            "java": "class Solution {\n    public int numIslands(char[][] grid) {\n        return 0;\n    }\n}\n",
            "python": "class Solution:\n    def numIslands(self, grid: list[list[str]]) -> int:\n        return 0\n",
            "javascript": "function numIslands(grid) {\n    return 0;\n}\n",
        },
        test_cases=(
            ProblemTestCase(stdin="3 3\n110\n110\n001\n", expected_output="2", display_input="3x3 grid (2 islands)", is_sample=True),
            ProblemTestCase(stdin="2 2\n11\n11\n", expected_output="1", display_input="2x2 grid (1 island)", is_sample=False),
        ),
    ),
    "climbing-stairs": VerifiedProblem(
        slug="climbing-stairs",
        title="Climbing Stairs",
        difficulty="Easy",
        topic="Dynamic Programming",
        aliases=("climbing stairs", "climb stairs"),
        statement=(
            "You are climbing a staircase that takes n steps to reach the top. "
            "Each time you can climb 1 or 2 steps. In how many distinct ways can you climb to the top?"
        ),
        constraints=("1 <= n <= 45",),
        examples=(
            {"input": "n = 2", "output": "2", "explanation": "1+1 or 2."},
            {"input": "n = 3", "output": "3", "explanation": "1+1+1, 1+2, or 2+1."},
        ),
        starter_code={
            "cpp": "class Solution {\npublic:\n    int climbStairs(int n) {\n        return 0;\n    }\n};\n",
            "java": "class Solution {\n    public int climbStairs(int n) {\n        return 0;\n    }\n}\n",
            "python": "class Solution:\n    def climbStairs(self, n: int) -> int:\n        return 0\n",
            "javascript": "function climbStairs(n) {\n    return 0;\n}\n",
        },
        test_cases=(
            ProblemTestCase(stdin="2\n", expected_output="2", display_input="n = 2", is_sample=True),
            ProblemTestCase(stdin="3\n", expected_output="3", display_input="n = 3", is_sample=True),
            ProblemTestCase(stdin="5\n", expected_output="8", display_input="n = 5", is_sample=False),
        ),
    ),
}


def get_problem(slug: str) -> VerifiedProblem | None:
    return PROBLEM_BANK.get(slug)
