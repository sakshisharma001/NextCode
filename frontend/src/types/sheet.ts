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
