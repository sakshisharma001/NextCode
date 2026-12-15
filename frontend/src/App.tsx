import { useEffect, useState } from "react";
import { HowItWorksModal } from "./components/HowItWorksModal";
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
  const [healthLoading, setHealthLoading] = useState<boolean>(true);

  const [sheets, setSheets] = useState<SheetSummary[]>([]);
  const [activeSheet, setActiveSheet] = useState<SheetDetail | null>(null);
  const [activeProblemSlug, setActiveProblemSlug] = useState<string | null>(null);
  const [activeRowId, setActiveRowId] = useState<number | null>(null);
  const [activeProblemTab, setActiveProblemTab] = useState<"description" | "submissions" | "twist">("description");
  const [role, setRole] = useState<"student" | "teacher">("student");
  const [showUploader, setShowUploader] = useState<boolean>(false);
  const [showGuide, setShowGuide] = useState<boolean>(false);
  const [loadingSheets, setLoadingSheets] = useState<boolean>(true);

  const fetchHealth = async () => {
    setHealthLoading(true);
    try {
      const res = await fetch("/api/health");
      const data = (await res.json()) as HealthResponse;
      setHealth(data);
    } catch {
      setHealth(null);
    } finally {
      setHealthLoading(false);
    }
  };

  const loadSheetDetail = async (sheetId: number) => {
    try {
      const res = await fetch(`/api/sheets/${sheetId}`);
      if (!res.ok) return;
      const detail = (await res.json()) as SheetDetail;
      setActiveSheet(detail);
      setShowUploader(false);
      localStorage.setItem(ACTIVE_SHEET_STORAGE_KEY, String(detail.id));
    } catch {
      // Handled gracefully.
    }
  };

  const loadSavedSheets = async () => {
    setLoadingSheets(true);
    try {
      const res = await fetch("/api/sheets");
      if (!res.ok) {
        setSheets([]);
        setShowUploader(true);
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

  const dbConnected = health?.database === "connected";

  return (
    <div className="app-shell">
      <nav className="navbar">
        <div className="navbar-inner">
          <div
            className="brand"
            onClick={() => {
              setRole("student");
              setActiveProblemSlug(null);
            }}
          >
            <div className="brand-mark">NC</div>
            <div>
              <h1 className="brand-title">NextCode</h1>
              <p className="brand-sub">DSA Practice Workspace</p>
            </div>
          </div>

          <div className="nav-actions">
            <div className="segmented" role="group" aria-label="Mode switcher">
              <button
                type="button"
                className={role === "student" ? "seg-btn seg-btn-active" : "seg-btn"}
                onClick={() => setRole("student")}
              >
                Practice
              </button>
              <button
                type="button"
                className={role === "teacher" ? "seg-btn seg-btn-active" : "seg-btn"}
                onClick={() => setRole("teacher")}
              >
                Teacher
              </button>
            </div>

            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => setShowGuide(true)}
            >
              How It Works
            </button>

            <button
              type="button"
              className="status-pill"
              onClick={() => void fetchHealth()}
              title="Click to refresh database status"
            >
              <span
                className={
                  healthLoading
                    ? "dot"
                    : dbConnected
                      ? "dot dot-green"
                      : health
                        ? "dot dot-amber"
                        : "dot dot-red"
                }
              />
              {healthLoading ? "Checking" : dbConnected ? "DB Ready" : health ? "DB Offline" : "Offline"}
            </button>
          </div>
        </div>
      </nav>

      <main className="page-container">
        {role === "teacher" ? (
          <TeacherDashboard />
        ) : loadingSheets ? (
          <div className="apple-card centered-card">
            <p className="card-subtitle">Loading your workspace...</p>
          </div>
        ) : activeProblemSlug ? (
          <ProblemWorkspace
            slug={activeProblemSlug}
            sheetRowId={activeRowId}
            initialTab={activeProblemTab}
            onSheetSynced={() => {
              if (activeSheet) void loadSheetDetail(activeSheet.id);
            }}
            onBack={() => {
              setActiveProblemSlug(null);
              setActiveRowId(null);
              if (activeSheet) void loadSheetDetail(activeSheet.id);
            }}
          />
        ) : showUploader || !activeSheet ? (
          <SheetUploadPreview
            onImported={handleSheetImported}
            onCancel={activeSheet ? () => setShowUploader(false) : undefined}
          />
        ) : (
          <SheetTracker
            sheet={activeSheet}
            sheets={sheets}
            onSelectSheet={(id) => void loadSheetDetail(id)}
            onNewSheet={() => setShowUploader(true)}
            onRowUpdated={handleRowUpdated}
            onOpenProblem={(slug, tab = "description", rowId) => {
              setActiveProblemTab(tab);
              setActiveRowId(rowId ?? null);
              setActiveProblemSlug(slug);
            }}
          />
        )}
      </main>

      {showGuide && <HowItWorksModal onClose={() => setShowGuide(false)} />}
    </div>
  );
}
