import { ChangeEvent, FormEvent, useRef, useState } from "react";
import type { SheetDetail, SheetPreviewResponse } from "../types/sheet";

interface SheetUploadPreviewProps {
  onImported: (sheet: SheetDetail) => void;
  onCancel?: () => void;
}

export function SheetUploadPreview({ onImported, onCancel }: SheetUploadPreviewProps) {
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

  const uploadAndPreviewFile = async (file: File) => {
    setSelectedFile(file);
    setUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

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

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      void uploadAndPreviewFile(file);
    }
  };

  const handleImport = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedFile || !preview || !questionCol) {
      setError("Select a valid file and Question column first.");
      return;
    }

    setImporting(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("question_col", questionCol);
      if (topicCol) formData.append("topic_col", topicCol);
      if (linkCol) formData.append("link_col", linkCol);
      if (sheetTitle.trim()) formData.append("title", sheetTitle.trim());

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

  const handleDemoImport = async () => {
    setImporting(true);
    setError(null);
    try {
      const response = await fetch("/api/sheets/demo-import", { method: "POST" });
      const payload = (await response.json()) as SheetDetail & { detail?: string };
      if (!response.ok) {
        setError(payload.detail ?? `Demo load failed (HTTP ${response.status}).`);
        return;
      }
      onImported(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error while loading demo sheet.");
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
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <section className="apple-card centered-card">
      <div className="tracker-top">
        <div>
          <h2 className="card-title">Import Practice Sheet</h2>
          <p className="card-subtitle">Start with a 1-click demo sheet or upload your own Excel / CSV.</p>
        </div>
        {onCancel && (
          <button type="button" className="btn btn-soft btn-sm" onClick={onCancel}>
            Back to Sheet
          </button>
        )}
      </div>

      <div className="dropzone">
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.csv"
          className="file-hidden"
          onChange={handleFileChange}
        />

        <div className="btn-row">
          <button
            type="button"
            className="btn btn-blue"
            disabled={uploading || importing}
            onClick={() => void handleDemoImport()}
          >
            {importing && !preview ? "Loading Demo..." : "Load Demo Sheet (1-Click)"}
          </button>

          <button
            type="button"
            className="btn btn-outline"
            disabled={uploading || importing}
            onClick={() => fileInputRef.current?.click()}
          >
            {uploading ? "Reading File..." : "Choose .xlsx / .csv"}
          </button>

          {preview && (
            <button type="button" className="btn btn-soft btn-sm" onClick={handleReset}>
              Clear
            </button>
          )}
        </div>

        <span className="brand-sub">
          {selectedFile ? `Selected: ${selectedFile.name}` : "Supports Striver, NeetCode, or custom college sheets"}
        </span>
      </div>

      {error && (
        <div className="alert alert-err" style={{ marginTop: 14 }} role="alert">
          {error}
        </div>
      )}

      {preview && (
        <div style={{ marginTop: 20 }}>
          <div className="btn-row" style={{ marginBottom: 10 }}>
            <span className="badge badge-blue">{preview.file_type.toUpperCase()}</span>
            <span className="badge">{preview.total_rows} Questions</span>
            <span className="badge">Showing First {preview.preview_rows.length}</span>
          </div>

          {preview.preview_rows.length > 0 && (
            <div className="table-shell">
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
                      <td style={{ color: "var(--text-muted)" }}>{rowIdx + 1}</td>
                      {preview.headers.map((_, colIdx) => (
                        <td key={colIdx}>{row[colIdx] || "—"}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <form className="mapping-box" onSubmit={(e) => void handleImport(e)}>
            <strong style={{ fontSize: "0.92rem" }}>Confirm Columns</strong>
            <div className="mapping-grid">
              <label className="field">
                <span>Sheet Name</span>
                <input
                  className="input"
                  type="text"
                  value={sheetTitle}
                  onChange={(e) => setSheetTitle(e.target.value)}
                />
              </label>

              <label className="field">
                <span>Question *</span>
                <select className="select" value={questionCol} onChange={(e) => setQuestionCol(e.target.value)} required>
                  {preview.headers.map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Topic</span>
                <select className="select" value={topicCol} onChange={(e) => setTopicCol(e.target.value)}>
                  <option value="">General</option>
                  {preview.headers.map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Link</span>
                <select className="select" value={linkCol} onChange={(e) => setLinkCol(e.target.value)}>
                  <option value="">None</option>
                  {preview.headers.map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="btn-row" style={{ marginTop: 14 }}>
              <button type="submit" className="btn btn-blue" disabled={importing || !questionCol}>
                {importing ? "Saving..." : "Save & Open Workspace"}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
