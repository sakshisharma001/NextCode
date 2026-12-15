export type RowStatus = "todo" | "attempted" | "solved";
export type SupportedLanguage = "cpp" | "java" | "python" | "javascript";
export type UiLanguage = "en" | "hinglish";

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
