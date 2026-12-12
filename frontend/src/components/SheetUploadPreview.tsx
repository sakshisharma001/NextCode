import { ChangeEvent, FormEvent, useRef, useState } from "react";
import type { SheetDetail, SheetPreviewResponse } from "../types/sheet";

interface SheetUploadPreviewProps {
  onImported: (sheet: SheetDetail) => void;
}

export function SheetUploadPreview({ onImported }: SheetUploadPreviewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<SheetPreviewResponse | null>(null);
  const [uploading, setUploading] = useState<boolean>(false);
  const [importing, setImporting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [sheetTitle, setSheetTitle] = useState<string>("");
  const [questionCol, setQuestionCol] = useState<string>("");
  const [topicCol, setTopicCol] = useState<string>("");
  const [linkCol, setLinkCol] = useState<string>("");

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
      setSheetTitle(payload.filename.replace(/\.(xlsx|csv)$/i, ""));
      setQuestionCol(payload.suggested_mapping.question ?? payload.headers[0] ?? "");
      setTopicCol(payload.suggested_mapping.topic ?? "");
      setLinkCol(payload.suggested_mapping.link ?? "");
    } catch (err) {
      setPreview(null);
      setError(err instanceof Error ? err.message : "Network error while uploading sheet.");
    } finally {
      setUploading(false);
    }
  };

  const handleImport = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedFile || !preview) {
      setError("Please upload and preview a sheet first.");
      return;
    }
    if (!questionCol) {
      setError("Please select the Question column.");
      return;
    }

    setImporting(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("question_col", questionCol);
      if (topicCol) {
        formData.append("topic_col", topicCol);
      }
      if (linkCol) {
        formData.append("link_col", linkCol);
      }
      if (sheetTitle.trim()) {
        formData.append("title", sheetTitle.trim());
      }

      const response = await fetch("/api/sheets/import", {
        method: "POST",
        body: formData,
      });
      const payload = (await response.json()) as SheetDetail & { detail?: string };

      if (!response.ok) {
        setError(payload.detail ?? `Import failed (HTTP ${response.status}).`);
        return;
      }

      onImported(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error while importing sheet.");
    } finally {
      setImporting(false);
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setPreview(null);
    setError(null);
    setSheetTitle("");
    setQuestionCol("");
    setTopicCol("");
    setLinkCol("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <section className="card">
      <div className="section-header">
        <div>
          <h2>Upload &amp; Map Practice Sheet (.xlsx / .csv)</h2>
          <p className="muted">
            Step 1: Sheet upload karke pehli 5 rows check karo. Step 2: Columns map karke save karo.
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
          <button type="submit" className="btn-primary" disabled={uploading || importing || !selectedFile}>
            {uploading ? "Parsing sheet..." : "Upload & Preview"}
          </button>
          {(selectedFile || preview) && (
            <button
              type="button"
              className="btn-secondary"
              onClick={handleReset}
              disabled={uploading || importing}
            >
              Clear
            </button>
          )}
        </div>
      </form>

      {error && (
        <div className="alert-error" role="alert">
          <strong>Error:</strong> {error}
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

          {preview.preview_rows.length === 0 ? (
            <p className="muted" style={{ marginTop: 12 }}>
              Headers detect ho gaye, par is sheet mein koi data row nahi mili.
            </p>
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

          <form className="mapping-panel" onSubmit={(e) => void handleImport(e)}>
            <h3>Map Sheet Columns</h3>
            <div className="mapping-grid">
              <label className="field">
                <span>Sheet Title</span>
                <input
                  type="text"
                  value={sheetTitle}
                  onChange={(e) => setSheetTitle(e.target.value)}
                  placeholder="My DSA Sheet"
                />
              </label>

              <label className="field">
                <span>Question Column *</span>
                <select value={questionCol} onChange={(e) => setQuestionCol(e.target.value)} required>
                  <option value="">-- Select column --</option>
                  {preview.headers.map((header) => (
                    <option key={header} value={header}>
                      {header}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Topic Column</span>
                <select value={topicCol} onChange={(e) => setTopicCol(e.target.value)}>
                  <option value="">None (Use General)</option>
                  {preview.headers.map((header) => (
                    <option key={header} value={header}>
                      {header}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Problem Link Column</span>
                <select value={linkCol} onChange={(e) => setLinkCol(e.target.value)}>
                  <option value="">None</option>
                  {preview.headers.map((header) => (
                    <option key={header} value={header}>
                      {header}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="button-row" style={{ marginTop: 14 }}>
              <button type="submit" className="btn-primary" disabled={importing || !questionCol}>
                {importing ? "Saving to Database..." : "Save Mapping & Import Sheet"}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
