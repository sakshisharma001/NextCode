import { ChangeEvent, FormEvent, useRef, useState } from "react";
import type { SheetPreviewResponse } from "../types/sheet";

export function SheetUploadPreview() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<SheetPreviewResponse | null>(null);
  const [uploading, setUploading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
    setError(null);
  };

  const handleUpload = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedFile) {
      setError("Please choose an .xlsx or .csv practice sheet first.");
      return;
    }

    setUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const response = await fetch("/api/sheets/preview", {
        method: "POST",
        body: formData,
      });
      const payload = (await response.json()) as SheetPreviewResponse & { detail?: string };

      if (!response.ok) {
        setPreview(null);
        setError(payload.detail ?? `Upload failed (HTTP ${response.status}).`);
        return;
      }

      setPreview(payload);
    } catch (err) {
      setPreview(null);
      setError(err instanceof Error ? err.message : "Network error while uploading sheet.");
    } finally {
      setUploading(false);
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setPreview(null);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <section className="card">
      <div className="section-header">
        <div>
          <h2>Upload Practice Sheet (.xlsx / .csv)</h2>
          <p className="muted">
            Step 1: Sheet upload karo, detected headers aur pehli 5 rows verify karo.
          </p>
        </div>
      </div>

      <form className="upload-form" onSubmit={(e) => void handleUpload(e)}>
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.csv"
          onChange={handleFileChange}
          aria-label="Upload Excel or CSV practice sheet"
        />
        <div className="button-row">
          <button type="submit" className="btn-primary" disabled={uploading || !selectedFile}>
            {uploading ? "Parsing sheet..." : "Upload & Preview"}
          </button>
          {(selectedFile || preview) && (
            <button type="button" className="btn-secondary" onClick={handleReset} disabled={uploading}>
              Clear
            </button>
          )}
        </div>
      </form>

      {error && (
        <div className="alert-error" role="alert">
          <strong>Upload Error:</strong> {error}
        </div>
      )}

      {preview && (
        <div className="preview-section">
          <div className="meta-strip">
            <span className="pill">
              <strong>File:</strong> {preview.filename}
            </span>
            <span className="pill">
              <strong>Format:</strong> {preview.file_type.toUpperCase()}
            </span>
            <span className="pill">
              <strong>Total Data Rows:</strong> {preview.total_rows}
            </span>
            <span className="pill">
              <strong>Showing:</strong> First {preview.preview_rows.length} row(s)
            </span>
          </div>

          <div className="suggestions-box">
            <span className="muted-label">Auto-detected column hints (Day 3 mapping ke liye):</span>
            <span>Question: <strong>{preview.suggested_mapping.question ?? "—"}</strong></span>
            <span>Topic: <strong>{preview.suggested_mapping.topic ?? "—"}</strong></span>
            <span>Link: <strong>{preview.suggested_mapping.link ?? "—"}</strong></span>
          </div>

          {preview.preview_rows.length === 0 ? (
            <p className="muted">Headers detect ho gaye, par is sheet mein koi data row nahi mili.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    {preview.headers.map((header) => (
                      <th key={header}>{header}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview.preview_rows.map((row, rowIdx) => (
                    <tr key={rowIdx}>
                      <td className="row-index">{rowIdx + 1}</td>
                      {preview.headers.map((_, colIdx) => (
                        <td key={colIdx}>{row[colIdx] || <span className="empty-cell">—</span>}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
