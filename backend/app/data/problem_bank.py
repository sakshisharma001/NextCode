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
    )
}


def get_problem(slug: str) -> VerifiedProblem | None:
    return PROBLEM_BANK.get(slug)
