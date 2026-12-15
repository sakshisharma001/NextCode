import re

from app.schemas import SupportedLanguage


class WrapperError(ValueError):
    """Raised when a problem wrapper cannot be constructed."""


def _sanitize_java_user_code(user_code: str) -> str:
    return re.sub(r"\bpublic\s+class\s+Solution\b", "class Solution", user_code)


def _wrap_cpp(user_code: str, main_body: str) -> str:
    return (
        "#include <iostream>\n"
        "#include <vector>\n"
        "#include <string>\n"
        "#include <stack>\n"
        "#include <unordered_map>\n"
        "#include <algorithm>\n"
        "#include <climits>\n"
        "using namespace std;\n\n"
        f"{user_code}\n\n"
        "int main() {\n"
        "    ios::sync_with_stdio(false);\n"
        "    cin.tie(nullptr);\n"
        f"{main_body}\n"
        "    return 0;\n"
        "}\n"
    )


def _wrap_java(user_code: str, main_body: str) -> str:
    sanitized = _sanitize_java_user_code(user_code)
    return (
        "import java.util.*;\n\n"
        "public class Main {\n"
        "    public static void main(String[] args) {\n"
        "        Scanner sc = new Scanner(System.in);\n"
        f"{main_body}\n"
        "    }\n"
        "}\n\n"
        f"{sanitized}\n"
    )


def _wrap_int_array_and_target(
    language: SupportedLanguage,
    user_code: str,
    cpp_call: str,
    java_call: str,
    py_call: str,
    js_call: str,
) -> str:
    if language == "cpp":
        return _wrap_cpp(
            user_code,
            "    int target, n;\n"
            "    if (!(cin >> target >> n)) return 0;\n"
            "    vector<int> nums(n);\n"
            "    for (int i = 0; i < n; ++i) cin >> nums[i];\n"
            "    Solution sol;\n"
            f"    {cpp_call}",
        )
    if language == "java":
        return _wrap_java(
            user_code,
            "        if (!sc.hasNextInt()) return;\n"
            "        int target = sc.nextInt();\n"
            "        int n = sc.nextInt();\n"
            "        int[] nums = new int[n];\n"
            "        for (int i = 0; i < n; i++) nums[i] = sc.nextInt();\n"
            "        Solution sol = new Solution();\n"
            f"        {java_call}",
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
            f"        {py_call}\n"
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
            f"    {js_call}\n"
            "}\n"
        )
    raise WrapperError(f"Unsupported language: {language}")


def wrap_user_code(problem_slug: str, language: SupportedLanguage, user_code: str) -> str:
    """Wrap LeetCode-style solution code with a runnable stdin/stdout driver."""
    if problem_slug == "minimum-size-subarray-sum":
        return _wrap_int_array_and_target(
            language,
            user_code,
            'cout << sol.minSubArrayLen(target, nums) << "\\n";',
            "System.out.println(sol.minSubArrayLen(target, nums));",
            "print(Solution().minSubArrayLen(target, nums))",
            "console.log(minSubArrayLen(target, nums));",
        )

    if problem_slug == "two-sum":
        return _wrap_int_array_and_target(
            language,
            user_code,
            'auto res = sol.twoSum(nums, target); for (size_t i = 0; i < res.size(); ++i) cout << (i ? " " : "") << res[i]; cout << "\\n";',
            'int[] res = sol.twoSum(nums, target); System.out.println(res.length >= 2 ? (res[0] + " " + res[1]) : "");',
            'res = Solution().twoSum(nums, target); print(" ".join(map(str, res)))',
            'console.log(twoSum(nums, target).join(" "));',
        )

    if problem_slug == "best-time-to-buy-and-sell-stock":
        return _wrap_int_array_and_target(
            language,
            user_code,
            'cout << sol.maxProfit(nums) << "\\n";',
            "System.out.println(sol.maxProfit(nums));",
            "print(Solution().maxProfit(nums))",
            "console.log(maxProfit(nums));",
        )

    if problem_slug == "binary-search":
        return _wrap_int_array_and_target(
            language,
            user_code,
            'cout << sol.search(nums, target) << "\\n";',
            "System.out.println(sol.search(nums, target));",
            "print(Solution().search(nums, target))",
            "console.log(search(nums, target));",
        )

    if problem_slug == "valid-parentheses":
        if language == "cpp":
            return _wrap_cpp(user_code, '    string s; if (getline(cin, s)) cout << (Solution().isValid(s) ? "true" : "false") << "\\n";')
        if language == "java":
            return _wrap_java(user_code, '        String s = sc.hasNextLine() ? sc.nextLine() : ""; System.out.println(new Solution().isValid(s) ? "true" : "false");')
        if language == "python":
            return f'import sys\n\n{user_code}\n\nif __name__ == "__main__":\n    s = sys.stdin.read().strip()\n    print("true" if Solution().isValid(s) else "false")\n'
        if language == "javascript":
            return f'const fs = require("fs");\n\n{user_code}\n\nconst s = fs.readFileSync(0, "utf8").trim();\nconsole.log(isValid(s) ? "true" : "false");\n'

    if problem_slug == "climbing-stairs":
        if language == "cpp":
            return _wrap_cpp(user_code, '    int n; if (cin >> n) cout << Solution().climbStairs(n) << "\\n";')
        if language == "java":
            return _wrap_java(user_code, '        if (sc.hasNextInt()) System.out.println(new Solution().climbStairs(sc.nextInt()));')
        if language == "python":
            return f'import sys\n\n{user_code}\n\nif __name__ == "__main__":\n    t = sys.stdin.read().strip().split()\n    if t: print(Solution().climbStairs(int(t[0])))\n'
        if language == "javascript":
            return f'const fs = require("fs");\n\n{user_code}\n\nconst t = fs.readFileSync(0, "utf8").trim().split(/\\s+/);\nif (t[0]) console.log(climbStairs(Number(t[0])));\n'

    if problem_slug == "number-of-islands":
        if language == "cpp":
            return _wrap_cpp(
                user_code,
                "    int r, c; if (!(cin >> r >> c)) return 0;\n"
                "    vector<vector<char>> grid(r, vector<char>(c));\n"
                "    for (int i = 0; i < r; ++i) { string line; cin >> line; for (int j = 0; j < c; ++j) grid[i][j] = line[j]; }\n"
                '    cout << Solution().numIslands(grid) << "\\n";',
            )
        if language == "java":
            return _wrap_java(
                user_code,
                "        if (!sc.hasNextInt()) return;\n"
                "        int r = sc.nextInt(), c = sc.nextInt();\n"
                "        char[][] grid = new char[r][c];\n"
                "        for (int i = 0; i < r; i++) grid[i] = sc.next().toCharArray();\n"
                "        System.out.println(new Solution().numIslands(grid));",
            )
        if language == "python":
            return (
                f"import sys\n\n{user_code}\n\nif __name__ == \"__main__\":\n"
                "    lines = [ln.strip() for ln in sys.stdin.read().splitlines() if ln.strip()]\n"
                "    if lines:\n"
                "        r, c = map(int, lines[0].split())\n"
                "        grid = [list(lines[1 + i][:c]) for i in range(r)]\n"
                "        print(Solution().numIslands(grid))\n"
            )
        if language == "javascript":
            return (
                f'const fs = require("fs");\n\n{user_code}\n\n'
                'const lines = fs.readFileSync(0, "utf8").trim().split(/\\r?\\n/).map(s => s.trim()).filter(Boolean);\n'
                "if (lines.length) {\n"
                "    const [r, c] = lines[0].split(/\\s+/).map(Number);\n"
                "    const grid = Array.from({length: r}, (_, i) => lines[1 + i].slice(0, c).split(''));\n"
                "    console.log(numIslands(grid));\n"
                "}\n"
            )

    raise WrapperError(f"No execution driver configured for '{problem_slug}'.")
