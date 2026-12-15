import { useEffect, useState } from "react";
import { Coins, Crown, Flame, LogOut, Swords, Trophy } from "lucide-react";
import { ArenaView } from "./components/ArenaView";
import { AuthScreen, rememberAccount } from "./components/AuthScreen";
import { HowItWorksModal } from "./components/HowItWorksModal";
import { LeaderboardView } from "./components/LeaderboardView";
import { ProblemWorkspace } from "./components/ProblemWorkspace";
import { ProfileView } from "./components/ProfileView";
import { SheetTracker } from "./components/SheetTracker";
import { SheetUploadPreview } from "./components/SheetUploadPreview";
import { TeacherDashboard } from "./components/TeacherDashboard";
import { WeeklyTestView } from "./components/WeeklyTestView";
import {
  apiFetch,
  getStoredToken,
  setStoredToken,
  setUnauthorizedHandler,
} from "./lib/api";
import type {
  AuthTokenResponse,
  AuthUser,
  ProfileResponse,
  SheetDetail,
  SheetRow,
  SheetSummary,
} from "./types/sheet";
import "./styles.css";

interface HealthResponse {
  status: string;
  database: string;
  detail?: string;
}

const ACTIVE_SHEET_STORAGE_KEY = "nextcode_active_sheet_id";
const THEME_STORAGE_KEY = "nextcode_theme";

export default function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState<boolean>(true);
  const [theme, setTheme] = useState<"dark" | "light">(
    () => (localStorage.getItem(THEME_STORAGE_KEY) === "light" ? "light" : "dark")
  );

  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [view, setView] = useState<"problems" | "weekly" | "arena" | "leaderboard" | "import" | "profile" | "teacher">("problems");
  const [rewardStats, setRewardStats] = useState<{ coins: number; streak: number } | null>(null);

  const [sheets, setSheets] = useState<SheetSummary[]>([]);
  const [activeSheet, setActiveSheet] = useState<SheetDetail | null>(null);
  const [activeProblemSlug, setActiveProblemSlug] = useState<string | null>(null);
  const [activeRowId, setActiveRowId] = useState<number | null>(null);
  const [activeProblemTab, setActiveProblemTab] = useState<"description" | "submissions" | "twist">("description");
  const [showGuide, setShowGuide] = useState<boolean>(false);
  const [loadingSheets, setLoadingSheets] = useState<boolean>(false);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  const loadRewardSummary = async () => {
    try {
      const res = await apiFetch("/api/learning/profile");
      if (!res.ok) return;
      const data = (await res.json()) as ProfileResponse;
      setRewardStats({ coins: data.coins, streak: data.streak_days });
    } catch {
      // Optional nav reward badge.
    }
  };

  const handleLogout = () => {
    setStoredToken(null);
    setUser(null);
    setRewardStats(null);
    setSheets([]);
    setActiveSheet(null);
    setActiveProblemSlug(null);
    setActiveRowId(null);
    setView("problems");
  };

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setSheets([]);
      setActiveSheet(null);
      setActiveProblemSlug(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const fetchHealth = async () => {
    setHealthLoading(true);
    try {
      const res = await fetch("/api/health");
      setHealth((await res.json()) as HealthResponse);
    } catch {
      setHealth(null);
    } finally {
      setHealthLoading(false);
    }
  };

  const loadSheetDetail = async (sheetId: number) => {
    try {
      const res = await apiFetch(`/api/sheets/${sheetId}`);
      if (!res.ok) return;
      const detail = (await res.json()) as SheetDetail;
      setActiveSheet(detail);
      setView("problems");
      localStorage.setItem(ACTIVE_SHEET_STORAGE_KEY, String(detail.id));
    } catch {
      // Handled gracefully.
    }
  };

  const loadSavedSheets = async () => {
    setLoadingSheets(true);
    try {
      const res = await apiFetch("/api/sheets");
      if (!res.ok) {
        setSheets([]);
        setView("import");
        return;
      }
      const list = (await res.json()) as SheetSummary[];
      setSheets(list);

      if (list.length > 0) {
        const storedId = Number(localStorage.getItem(ACTIVE_SHEET_STORAGE_KEY));
        const target = list.find((s) => s.id === storedId) ?? list[0];
        await loadSheetDetail(target.id);
      } else {
        setView("import");
      }
    } catch {
      setView("import");
    } finally {
      setLoadingSheets(false);
    }
  };

  useEffect(() => {
    void fetchHealth();
    const restoreSession = async () => {
      const token = getStoredToken();
      if (!token) {
        setAuthChecking(false);
        return;
      }
      try {
        const res = await apiFetch("/api/auth/me");
        if (res.ok) {
          const me = (await res.json()) as AuthUser;
          setUser(me);
          setView(me.role === "teacher" ? "teacher" : "problems");
          await loadSavedSheets();
          void loadRewardSummary();
        } else {
          setStoredToken(null);
        }
      } catch {
        setStoredToken(null);
      } finally {
        setAuthChecking(false);
      }
    };
    void restoreSession();
  }, []);

  const handleAuthenticated = (payload: AuthTokenResponse) => {
    setStoredToken(payload.access_token);
    setUser(payload.user);
    setView(payload.user.role === "teacher" ? "teacher" : "problems");
    void loadSavedSheets();
    void loadRewardSummary();
  };

  const handleSheetImported = (sheet: SheetDetail) => {
    setActiveSheet(sheet);
    setView("problems");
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
  const inIde = Boolean(user && view === "problems" && activeProblemSlug);

  return (
    <div className="app-shell">
      <nav className="navbar">
        <div className="navbar-inner">
          <div className="nav-left">
            <div
              className="brand"
              onClick={() => {
                setActiveProblemSlug(null);
                setView(user?.role === "teacher" ? "teacher" : "problems");
              }}
            >
              <img src="/nextcode-logo.jpg" alt="NextCode" className="brand-logo-img" />
              <h1 className="brand-title">NextCode</h1>
            </div>

            {user && (
              <div className="nav-tabs">
                <button
                  type="button"
                  className={view === "problems" ? "nav-tab nav-tab-active" : "nav-tab"}
                  onClick={() => {
                    setActiveProblemSlug(null);
                    setView("problems");
                  }}
                >
                  Problems
                </button>
                <button
                  type="button"
                  className={view === "weekly" ? "nav-tab nav-tab-active" : "nav-tab"}
                  onClick={() => {
                    setActiveProblemSlug(null);
                    setView("weekly");
                  }}
                  style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
                >
                  <Trophy size={13} /> Weekly Test
                </button>
                <button
                  type="button"
                  className={view === "arena" ? "nav-tab nav-tab-active" : "nav-tab"}
                  onClick={() => {
                    setActiveProblemSlug(null);
                    setView("arena");
                  }}
                  style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
                >
                  <Swords size={13} /> 1v1 Arena
                </button>
                <button
                  type="button"
                  className={view === "leaderboard" ? "nav-tab nav-tab-active" : "nav-tab"}
                  onClick={() => {
                    setActiveProblemSlug(null);
                    setView("leaderboard");
                  }}
                  style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
                >
                  <Crown size={13} /> Leaderboard
                </button>
                <button
                  type="button"
                  className={view === "import" ? "nav-tab nav-tab-active" : "nav-tab"}
                  onClick={() => {
                    setActiveProblemSlug(null);
                    setView("import");
                  }}
                >
                  Import Sheet
                </button>
                <button
                  type="button"
                  className={view === "profile" ? "nav-tab nav-tab-active" : "nav-tab"}
                  onClick={() => {
                    setActiveProblemSlug(null);
                    setView("profile");
                  }}
                >
                  Profile
                </button>
                {user.role === "teacher" && (
                  <button
                    type="button"
                    className={view === "teacher" ? "nav-tab nav-tab-active" : "nav-tab"}
                    onClick={() => {
                      setActiveProblemSlug(null);
                      setView("teacher");
                    }}
                  >
                    Teacher Insights
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="nav-actions">
            <div className="segmented" aria-label="Color theme">
              <button
                type="button"
                className={theme === "dark" ? "seg-btn seg-btn-active" : "seg-btn"}
                onClick={() => setTheme("dark")}
              >
                Dark
              </button>
              <button
                type="button"
                className={theme === "light" ? "seg-btn seg-btn-active" : "seg-btn"}
                onClick={() => setTheme("light")}
              >
                Light
              </button>
            </div>

            <button type="button" className="btn btn-soft btn-sm" onClick={() => setShowGuide(true)}>
              Guide
            </button>

            <button
              type="button"
              className="status-pill"
              onClick={() => void fetchHealth()}
              title="Refresh database status"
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
              {healthLoading ? "..." : dbConnected ? "DB Ready" : health ? "DB Offline" : "Offline"}
            </button>

            {user && (
              <div className="btn-row">
                {rewardStats && (
                  <button
                    type="button"
                    className="reward-pill"
                    onClick={() => {
                      setActiveProblemSlug(null);
                      setView("weekly");
                    }}
                    title="View streak & earn Coins in Weekly Test"
                  >
                    <Flame size={13} /> {rewardStats.streak}d
                    <Coins size={13} /> {rewardStats.coins}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 10px" }}
                  onClick={() => {
                    setActiveProblemSlug(null);
                    setView("profile");
                  }}
                >
                  <span className="nav-avatar">
                    {user.avatar_url ? (
                      <img src={user.avatar_url} alt={user.name} className="avatar-img-cover" />
                    ) : (
                      user.name.slice(0, 2).toUpperCase()
                    )}
                  </span>
                  {user.name}
                </button>
                <button type="button" className="btn btn-soft btn-sm" onClick={handleLogout} title="Sign Out">
                  <LogOut size={13} />
                </button>
              </div>
            )}
          </div>
        </div>
      </nav>

      <main className={inIde ? "page-container page-container-ide" : "page-container"}>
        {authChecking ? (
          <div className="lc-card centered-card">
            <p className="card-subtitle">Checking session...</p>
          </div>
        ) : !user ? (
          <AuthScreen onAuthenticated={handleAuthenticated} />
        ) : view === "teacher" && user.role === "teacher" ? (
          <TeacherDashboard />
        ) : activeProblemSlug ? (
          <ProblemWorkspace
            slug={activeProblemSlug}
            sheetRowId={activeRowId}
            initialTab={activeProblemTab}
            theme={theme}
            onSheetSynced={() => {
              if (activeSheet) void loadSheetDetail(activeSheet.id);
              void loadRewardSummary();
            }}
            onBack={() => {
              setActiveProblemSlug(null);
              setActiveRowId(null);
              if (activeSheet) void loadSheetDetail(activeSheet.id);
              void loadRewardSummary();
            }}
          />
        ) : view === "weekly" ? (
          <WeeklyTestView
            onOpenProblem={(slug) => {
              setActiveProblemTab("description");
              setActiveRowId(null);
              setActiveProblemSlug(slug);
              setView("problems");
            }}
            onRewardsUpdated={() => void loadRewardSummary()}
          />
        ) : view === "arena" ? (
          <ArenaView
            userName={user.name}
            onRewardsUpdated={() => void loadRewardSummary()}
            onOpenProblem={(slug) => {
              setActiveProblemTab("description");
              setActiveRowId(null);
              setActiveProblemSlug(slug);
              setView("problems");
            }}
          />
        ) : view === "leaderboard" ? (
          <LeaderboardView
            currentUserId={user.id}
            onChallengeArena={() => setView("arena")}
          />
        ) : view === "profile" ? (
          <ProfileView
            onOpenProblem={(slug) => {
              setActiveProblemTab("description");
              setActiveRowId(null);
              setActiveProblemSlug(slug);
              setView("problems");
            }}
            onOpenWeeklyTest={() => setView("weekly")}
            onAvatarUpdated={(updatedUser) => {
              setUser(updatedUser);
              const tok = getStoredToken();
              if (tok) rememberAccount({ access_token: tok, token_type: "bearer", user: updatedUser });
            }}
          />
        ) : loadingSheets ? (
          <div className="lc-card centered-card">
            <p className="card-subtitle">Loading workspace...</p>
          </div>
        ) : view === "import" || !activeSheet ? (
          <SheetUploadPreview
            onImported={handleSheetImported}
            onCancel={activeSheet ? () => setView("problems") : undefined}
          />
        ) : (
          <SheetTracker
            sheet={activeSheet}
            sheets={sheets}
            onSelectSheet={(id) => void loadSheetDetail(id)}
            onNewSheet={() => setView("import")}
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
