export type RowStatus = "todo" | "attempted" | "solved";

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
