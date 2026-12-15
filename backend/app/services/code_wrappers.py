import re

from app.schemas import SupportedLanguage


class WrapperError(ValueError):
    """Raised when a problem wrapper cannot be constructed."""


def _sanitize_java_user_code(user_code: str) -> str:
    # Judge0 compiles Main.java; having a second public class fails compilation.
    return re.sub(r"\bpublic\s+class\s+Solution\b", "class Solution", user_code)


def wrap_user_code(problem_slug: str, language: SupportedLanguage, user_code: str) -> str:
    """Wrap LeetCode-style solution code with a runnable stdin/stdout driver."""
    if problem_slug != "minimum-size-subarray-sum":
        raise WrapperError(f"No execution driver configured for '{problem_slug}'.")

    if language == "cpp":
        return (
            "#include <iostream>\n"
            "#include <vector>\n"
            "#include <algorithm>\n"
            "#include <climits>\n"
            "using namespace std;\n\n"
            f"{user_code}\n\n"
            "int main() {\n"
            "    ios::sync_with_stdio(false);\n"
            "    cin.tie(nullptr);\n"
            "    int target, n;\n"
            "    if (!(cin >> target >> n)) return 0;\n"
            "    vector<int> nums(n);\n"
            "    for (int i = 0; i < n; ++i) cin >> nums[i];\n"
            "    Solution sol;\n"
            '    cout << sol.minSubArrayLen(target, nums) << "\\n";\n'
            "    return 0;\n"
            "}\n"
        )

    if language == "java":
        sanitized = _sanitize_java_user_code(user_code)
        return (
            "import java.util.*;\n\n"
            "public class Main {\n"
            "    public static void main(String[] args) {\n"
            "        Scanner sc = new Scanner(System.in);\n"
            "        if (!sc.hasNextInt()) return;\n"
            "        int target = sc.nextInt();\n"
            "        int n = sc.nextInt();\n"
            "        int[] nums = new int[n];\n"
            "        for (int i = 0; i < n; i++) nums[i] = sc.nextInt();\n"
            "        Solution sol = new Solution();\n"
            "        System.out.println(sol.minSubArrayLen(target, nums));\n"
            "    }\n"
            "}\n\n"
            f"{sanitized}\n"
        )

    if language == "python":
        return (
            "import sys\n\n"
            f"{user_code}\n\n"
            'if __name__ == "__main__":\n'
            "    tokens = sys.stdin.read().strip().split()\n"
            "    if len(tokens) >= 2:\n"
            "        target = int(tokens[0])\n"
            "        n = int(tokens[1])\n"
            "        nums = [int(x) for x in tokens[2 : 2 + n]]\n"
            "        print(Solution().minSubArrayLen(target, nums))\n"
        )

    if language == "javascript":
        return (
            'const fs = require("fs");\n\n'
            f"{user_code}\n\n"
            'const tokens = fs.readFileSync(0, "utf8").trim().split(/\\s+/).filter(Boolean);\n'
            "if (tokens.length >= 2) {\n"
            "    const target = Number(tokens[0]);\n"
            "    const n = Number(tokens[1]);\n"
            "    const nums = tokens.slice(2, 2 + n).map(Number);\n"
            "    console.log(minSubArrayLen(target, nums));\n"
            "}\n"
        )

    raise WrapperError(f"Unsupported language: {language}")
