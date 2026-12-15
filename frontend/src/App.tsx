import { useEffect, useState } from "react";
import { ProblemWorkspace } from "./components/ProblemWorkspace";
import { SheetTracker } from "./components/SheetTracker";
import { SheetUploadPreview } from "./components/SheetUploadPreview";
import { TeacherDashboard } from "./components/TeacherDashboard";
import type { SheetDetail, SheetRow, SheetSummary } from "./types/sheet";
import "./styles.css";

interface HealthResponse {
  status: string;
  database: string;
  detail?: string;
}

const ACTIVE_SHEET_STORAGE_KEY = "nextcode_active_sheet_id";

export default function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [healthLoading, setHealthLoading] = useState<boolean>(true);

  const [sheets, setSheets] = useState<SheetSummary[]>([]);
  const [activeSheet, setActiveSheet] = useState<SheetDetail | null>(null);
  const [activeProblemSlug, setActiveProblemSlug] = useState<string | null>(null);
  const [role, setRole] = useState<"student" | "teacher">("student");
  const [showUploader, setShowUploader] = useState<boolean>(false);
  const [loadingSheets, setLoadingSheets] = useState<boolean>(true);

  const fetchHealth = async () => {
    setHealthLoading(true);
    setHealthError(null);
    try {
      const res = await fetch("/api/health");
      const data = (await res.json()) as HealthResponse;
      setHealth(data);
      if (!res.ok) {
        setHealthError(data.detail ?? `HTTP ${res.status}`);
      }
    } catch (err) {
      setHealth(null);
      setHealthError(err instanceof Error ? err.message : "Backend unreachable");
    } finally {
      setHealthLoading(false);
    }
  };

  const loadSheetDetail = async (sheetId: number) => {
    try {
      const res = await fetch(`/api/sheets/${sheetId}`);
      if (!res.ok) {
        return;
      }
      const detail = (await res.json()) as SheetDetail;
      setActiveSheet(detail);
      setShowUploader(false);
      localStorage.setItem(ACTIVE_SHEET_STORAGE_KEY, String(detail.id));
    } catch {
      // Handled gracefully if backend/DB is offline.
    }
  };

  const loadSavedSheets = async () => {
    setLoadingSheets(true);
    try {
      const res = await fetch("/api/sheets");
      if (!res.ok) {
        setSheets([]);
        return;
      }
      const list = (await res.json()) as SheetSummary[];
      setSheets(list);

      if (list.length > 0) {
        const storedId = Number(localStorage.getItem(ACTIVE_SHEET_STORAGE_KEY));
        const target = list.find((s) => s.id === storedId) ?? list[0];
        await loadSheetDetail(target.id);
      } else {
        setShowUploader(true);
      }
    } catch {
      setShowUploader(true);
    } finally {
      setLoadingSheets(false);
    }
  };

  useEffect(() => {
    void fetchHealth();
    void loadSavedSheets();
  }, []);

  const handleSheetImported = (sheet: SheetDetail) => {
    setActiveSheet(sheet);
    setShowUploader(false);
    localStorage.setItem(ACTIVE_SHEET_STORAGE_KEY, String(sheet.id));
    setSheets((prev) => [
      {
        id: sheet.id,
        title: sheet.title,
        filename: sheet.filename,
        file_type: sheet.file_type,
        total_rows: sheet.rows.length,
        solved_count: sheet.rows.filter((r) => r.status === "solved").length,
        created_at: sheet.created_at,
      },
      ...prev.filter((s) => s.id !== sheet.id),
    ]);
  };

  const handleRowUpdated = (updatedRow: SheetRow) => {
    setActiveSheet((prev) => {
      if (!prev) return prev;
      const updatedRows = prev.rows.map((r) => (r.id === updatedRow.id ? updatedRow : r));
      const solved = updatedRows.filter((r) => r.status === "solved").length;
      setSheets((list) =>
        list.map((s) => (s.id === prev.id ? { ...s, solved_count: solved } : s))
      );
      return { ...prev, rows: updatedRows };
    });
  };

  const badgeClass = healthLoading
    ? "health-badge"
    : health?.database === "connected"
      ? "health-badge health-ok"
      : health
        ? "health-badge health-warn"
        : "health-badge health-err";

  return (
    <main className="page">
      <header className="topbar">
        <div>
          <h1>NextCode</h1>
          <p className="subtitle">Sheet-First Multilingual DSA Placement Prep</p>
        </div>

        <div className="button-row" style={{ alignItems: "center" }}>
          <div className="lang-toggle" role="group" aria-label="Role switcher">
            <button
              type="button"
              className={role === "student" ? "btn-small btn-small-active" : "btn-small"}
              onClick={() => setRole("student")}
            >
              Student View
            </button>
            <button
              type="button"
              className={role === "teacher" ? "btn-small btn-small-active" : "btn-small"}
              onClick={() => setRole("teacher")}
            >
              Teacher View
            </button>
          </div>

          <div className={badgeClass} title={healthError ?? undefined}>
          <span>
            {healthLoading
              ? "Checking API..."
              : health?.database === "connected"
                ? "API + PostgreSQL Connected"
                : health
                  ? "API Ready (DB Disconnected)"
                  : "Backend Unreachable"}
          </span>
          <button type="button" className="link-btn" onClick={() => void fetchHealth()}>
            Refresh
          </button>
        </div>
        </div>
      </header>

      {role === "teacher" ? (
        <TeacherDashboard />
      ) : (
        <>
          <div className="sheet-nav">
        <div className="sheet-nav-left">
          {sheets.length > 0 && (
            <label className="filter-label">
              <span>Saved Sheet:</span>
              <select
                value={activeSheet?.id ?? ""}
                onChange={(e) => {
                  const id = Number(e.target.value);
                  if (id) {
                    void loadSheetDetail(id);
                  }
                }}
              >
                {sheets.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} ({s.solved_count}/{s.total_rows})
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className="button-row">
          {activeSheet && showUploader && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setShowUploader(false)}
            >
              Back to Tracker
            </button>
          )}
          <button
            type="button"
            className={showUploader ? "btn-secondary" : "btn-primary"}
            onClick={() => setShowUploader(true)}
          >
            + Upload New Sheet
          </button>
        </div>
      </div>

      {loadingSheets && <p className="muted">Loading saved practice sheets...</p>}

      {!loadingSheets && activeProblemSlug && (
        <ProblemWorkspace
          slug={activeProblemSlug}
          onBack={() => setActiveProblemSlug(null)}
        />
      )}

      {!loadingSheets && !activeProblemSlug && (showUploader || !activeSheet) && (
        <SheetUploadPreview onImported={handleSheetImported} />
      )}

      {!loadingSheets && !activeProblemSlug && !showUploader && activeSheet && (
        <SheetTracker
          sheet={activeSheet}
          onRowUpdated={handleRowUpdated}
          onOpenProblem={(slug) => setActiveProblemSlug(slug)}
        />
      )}
        </>
      )}
    </main>
  );
}
