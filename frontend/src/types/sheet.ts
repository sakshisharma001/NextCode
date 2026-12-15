export type RowStatus = "todo" | "attempted" | "solved";
export type SupportedLanguage = "cpp" | "java" | "python" | "javascript";
export type UiLanguage = "en" | "hinglish";
export type UserRole = "student" | "teacher";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  phone?: string;
  phone_verified?: boolean;
  avatar_url?: string;
  auth_provider?: string;
  login_count?: number;
  last_login_at?: string | null;
  role: UserRole;
  created_at: string;
}

export interface OtpResponse {
  sent: boolean;
  target: string;
  expires_in_seconds: number;
  delivery_channel: string;
  dev_otp_preview?: string | null;
  message: string;
}

export interface LoginUserItem {
  id: number;
  name: string;
  email: string;
  phone: string;
  phone_verified: boolean;
  role: UserRole;
  auth_provider: string;
  login_count: number;
  last_login_at: string | null;
  created_at: string;
}

export interface LoginEventItem {
  id: number;
  user_name: string;
  email: string;
  phone: string;
  role: string;
  auth_method: string;
  created_at: string;
}

export interface LoginAnalyticsResponse {
  total_users: number;
  total_logins: number;
  verified_phones_count: number;
  users: LoginUserItem[];
  recent_events: LoginEventItem[];
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  user: AuthUser;
}

export interface SuggestedMapping {
  question: string | null;
  topic: string | null;
  link: string | null;
}

export interface SheetPreviewResponse {
  filename: string;
  file_type: string;
  total_rows: number;
  headers: string[];
  preview_rows: string[][];
  suggested_mapping: SuggestedMapping;
}

export interface SheetRow {
  id: number;
  sheet_id: number;
  row_order: number;
  question: string;
  topic: string;
  link: string;
  status: RowStatus;
  notes: string;
  updated_at: string;
  matched_problem_slug?: string | null;
  difficulty?: string | null;
}

export interface SheetSummary {
  id: number;
  title: string;
  filename: string;
  file_type: string;
  total_rows: number;
  solved_count: number;
  created_at: string;
}

export interface SheetDetail {
  id: number;
  title: string;
  filename: string;
  file_type: string;
  question_col: string;
  topic_col: string | null;
  link_col: string | null;
  created_at: string;
  rows: SheetRow[];
}

export interface ProblemExample {
  input: string;
  output: string;
  explanation: string;
}

export interface ProblemDetail {
  slug: string;
  title: string;
  difficulty: string;
  topic: string;
  statement: string;
  constraints: string[];
  examples: ProblemExample[];
  starter_code: Record<SupportedLanguage, string>;
  drafts: Record<SupportedLanguage, string>;
  sample_stdin: string;
}

export interface RunnerLanguageInfo {
  language: SupportedLanguage;
  judge0_id: number | null;
  judge0_name: string | null;
  verified_on_runner: boolean;
}

export interface LanguagesStatusResponse {
  runner_url: string;
  runner_reachable: boolean;
  detail?: string | null;
  languages: RunnerLanguageInfo[];
}

export interface ExecutionRunResult {
  language: SupportedLanguage;
  judge0_language_id: number;
  judge0_language_name: string;
  status_id: number;
  status_description: string;
  stdout: string;
  stderr: string;
  compile_output: string;
  time?: string | null;
  memory?: number | null;
}

export interface SubmissionResult {
  id: number | null;
  problem_slug: string;
  language: SupportedLanguage;
  verdict: string;
  passed_count: number;
  total_count: number;
  failing_input: string;
  expected_output: string;
  actual_output: string;
  error_output: string;
  saved_to_db: boolean;
  created_at: string;
}

export interface DryRunStep {
  step: number;
  left: number;
  right: number;
  window_sum: number;
  best_len: string;
  explanation: string;
}

export interface LineDoubtResult {
  start_line: number;
  end_line: number;
  topic_tag: string;
  explanation: string;
  tip: string;
}

export interface ApproachReviewResult {
  detected_approach: string;
  time_complexity: string;
  space_complexity: string;
  summary: string;
  tradeoffs: string;
  better_approach: string;
}

export interface TwistSpec {
  problem_slug: string;
  twist1_title: string;
  twist1_story: string;
  twist1_options: string[];
  twist2_title: string;
  twist2_condition: string;
  twist2_default_counterexample_target: number;
  twist2_default_counterexample_nums: number[];
  twist1_passed: boolean;
  twist2_prediction: string;
  twist2_reason: string;
  twist2_adapted: boolean;
}

export interface Twist1Result {
  passed: boolean;
  feedback: string;
}

export interface Twist2Result {
  broken: boolean;
  old_algo_output: number;
  true_optimal_output: number;
  feedback: string;
}

export interface RevisionTask {
  headline: string;
  reason: string;
  recommended_action: string;
  priority: "high" | "medium" | "normal";
}

export interface StudentMasteryRow {
  student_name: string;
  base_solved: boolean;
  twist1_passed: boolean;
  twist2_adapted: boolean;
  attempts_count: number;
  status_label: string;
}

export interface TeacherInsights {
  problem_slug: string;
  assigned_sheet_title: string | null;
  total_students: number;
  base_solved_count: number;
  twist1_passed_count: number;
  twist2_adapted_count: number;
  weakest_concept: string;
  students: StudentMasteryRow[];
}

export interface WeeklyQuestionItem {
  question_id: string;
  problem_slug: string;
  problem_title: string;
  topic: string;
  difficulty: string;
  kind: string;
  source_pool: string;
  prompt: string;
  options: string[];
}

export interface WeeklyTestResponse {
  week_key: string;
  solved_pool_count: number;
  reward_coins_max: number;
  questions: WeeklyQuestionItem[];
}

export interface WeeklyQuestionVerdict {
  question_id: string;
  problem_slug: string;
  problem_title: string;
  selected_option: string;
  correct_option: string;
  is_correct: boolLike;
  explanation: string;
}

type boolLike = boolean;

export interface WeeklyTestSubmitResponse {
  week_key: string;
  question_count: number;
  correct_count: number;
  score_percent: number;
  coins_earned: number;
  xp_earned: number;
  bonus_unlocked: boolean;
  reward_title: string;
  results: WeeklyQuestionVerdict[];
}

export interface ActivityDay {
  date: string;
  count: number;
}

export interface RewardBadge {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  reward_coins: number;
}

export interface ProfileSubmissionItem {
  id: number;
  problem_slug: string;
  problem_title: string;
  language: SupportedLanguage;
  verdict: string;
  passed_count: number;
  total_count: number;
  created_at: string;
}

export interface WeeklyHistoryItem {
  id: number;
  week_key: string;
  correct_count: number;
  question_count: number;
  coins_earned: number;
  xp_earned: number;
  created_at: string;
}

export interface ProfileResponse {
  user: AuthUser;
  rank_title: string;
  xp: number;
  coins: number;
  streak_days: number;
  solved_total: number;
  easy_solved: number;
  medium_solved: number;
  sheet_solved: number;
  sheet_total: number;
  twists_passed: number;
  language_counts: Record<SupportedLanguage, number>;
  activity_calendar: ActivityDay[];
  badges: RewardBadge[];
  recent_submissions: ProfileSubmissionItem[];
  weekly_history: WeeklyHistoryItem[];
}

export interface LeaderboardEntry {
  rank: number;
  user_id: number;
  name: string;
  avatar_url: string;
  role: UserRole;
  rank_title: string;
  coins: number;
  xp: number;
  solved_total: number;
  streak_days: number;
  twists_passed: number;
  duel_wins: number;
}

export interface LeaderboardResponse {
  entries: LeaderboardEntry[];
  current_user_rank: number | null;
}

export interface DuelMatchResponse {
  match_id: number;
  opponent_name: string;
  opponent_type: "human" | "bot";
  bot_difficulty: string;
  questions: WeeklyQuestionItem[];
}

export interface DuelRoundResult {
  question_id: string;
  problem_slug: string;
  problem_title: string;
  is_correct: boolean;
  correct_option: string;
  explanation: string;
}

export interface DuelSubmitResponse {
  match_id: number;
  opponent_name: string;
  is_bot: boolean;
  player_score: number;
  opponent_score: number;
  total_questions: number;
  outcome: "win" | "draw" | "loss";
  coins_earned: number;
  xp_earned: number;
  rounds: DuelRoundResult[];
}
