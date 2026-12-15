import { useEffect, useState } from "react";
import { RefreshCw, Share2, Users } from "lucide-react";
import { apiFetch } from "../lib/api";
import type { SheetSummary, TeacherInsights } from "../types/sheet";

export function TeacherDashboard() {
  const [insights, setInsights] = useState<TeacherInsights | null>(null);
  const [sheets, setSheets] = useState<SheetSummary[]>([]);
  const [selectedSheetId, setSelectedSheetId] = useState<string>("");
  const [assignMessage, setAssignMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [seeding, setSeeding] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadInsights = async () => {
    setLoading(true);
    setError(null);
    try {
      const [insRes, sheetsRes] = await Promise.all([
        apiFetch("/api/learning/teacher/insights"),
        apiFetch("/api/sheets"),
      ]);
      if (!insRes.ok) {
        setError(`Failed to load teacher insights (HTTP ${insRes.status})`);
        return;
      }
      setInsights((await insRes.json()) as TeacherInsights);
      if (sheetsRes.ok) {
        const list = (await sheetsRes.json()) as SheetSummary[];
        setSheets(list);
        if (list.length > 0 && !selectedSheetId) {
          setSelectedSheetId(String(list[0].id));
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadInsights();
  }, []);

  const handleSeedDemo = async () => {
    setSeeding(true);
    setError(null);
    try {
      const res = await apiFetch("/api/learning/teacher/seed-demo", { method: "POST" });
      if (!res.ok) {
        const err = (await res.json()) as { detail?: string };
        setError(err.detail ?? `Seed failed (HTTP ${res.status})`);
        return;
      }
      setInsights((await res.json()) as TeacherInsights);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error.");
    } finally {
      setSeeding(false);
    }
  };

  const handleAssignSheet = async () => {
    if (!selectedSheetId) return;
    setAssignMessage(null);
    const res = await apiFetch(`/api/sheets/${selectedSheetId}/assign`, { method: "POST" });
    if (res.ok) {
      setAssignMessage("Sheet assigned to all students in your class ✓");
      void loadInsights();
    }
  };

  if (loading) {
    return (
      <section className="lc-card">
        <p className="card-subtitle">Loading class analytics...</p>
      </section>
    );
  }

  const pct = (val: number, total: number) => (total > 0 ? Math.round((val / total) * 100) : 0);

  return (
    <section className="lc-card">
      <div className="toolbar" style={{ marginBottom: 0 }}>
        <div>
          <h2 className="card-title">Teacher Concept Insights</h2>
          <p className="card-subtitle">
            Assigned Sheet: <strong>{insights?.assigned_sheet_title ?? "Default Sheet"}</strong> • Focus:{" "}
            <code>{insights?.problem_slug ?? "minimum-size-subarray-sum"}</code>
          </p>
        </div>

        <div className="btn-row">
          {sheets.length > 0 && (
            <>
              <select
                className="select-compact"
                value={selectedSheetId}
                onChange={(e) => setSelectedSheetId(e.target.value)}
                aria-label="Select sheet to assign"
              >
                {sheets.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
              <button type="button" className="btn btn-green btn-sm" onClick={() => void handleAssignSheet()}>
                <Share2 size={14} /> Assign to Class
              </button>
            </>
          )}

          <button type="button" className="btn btn-soft btn-sm" disabled={seeding} onClick={() => void handleSeedDemo()}>
            <Users size={14} /> {seeding ? "Loading..." : "Load Demo Class"}
          </button>
          <button type="button" className="btn btn-amber btn-sm" onClick={() => void loadInsights()}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {assignMessage && (
        <div className="alert alert-ok" style={{ marginTop: 12 }}>
          {assignMessage}
        </div>
      )}

      {error && (
        <div className="alert alert-err" style={{ marginTop: 14 }} role="alert">
          {error}
        </div>
      )}

      {insights && (
        <>
          <div className="kpi-row">
            <div className="kpi-tile">
              <div className="kpi-value">{insights.base_solved_count} / {insights.total_students}</div>
              <div className="card-subtitle">Base Solved ({pct(insights.base_solved_count, insights.total_students)}%)</div>
              <div className="funnel-bar-bg">
                <div
                  className="funnel-bar-fill"
                  style={{
                    width: `${pct(insights.base_solved_count, insights.total_students)}%`,
                    background: "var(--lc-green)",
                  }}
                />
              </div>
            </div>

            <div className="kpi-tile">
              <div className="kpi-value">{insights.twist1_passed_count} / {insights.total_students}</div>
              <div className="card-subtitle">Pattern Recognized ({pct(insights.twist1_passed_count, insights.total_students)}%)</div>
              <div className="funnel-bar-bg">
                <div
                  className="funnel-bar-fill"
                  style={{
                    width: `${pct(insights.twist1_passed_count, insights.total_students)}%`,
                    background: "var(--lc-blue)",
                  }}
                />
              </div>
            </div>

            <div className="kpi-tile">
              <div className="kpi-value">{insights.twist2_adapted_count} / {insights.total_students}</div>
              <div className="card-subtitle">Constraint Adapted ({pct(insights.twist2_adapted_count, insights.total_students)}%)</div>
              <div className="funnel-bar-bg">
                <div
                  className="funnel-bar-fill"
                  style={{
                    width: `${pct(insights.twist2_adapted_count, insights.total_students)}%`,
                    background: "var(--lc-violet)",
                  }}
                />
              </div>
            </div>
          </div>

          <div className="alert alert-info" style={{ marginTop: 14 }}>
            <strong>Weakest Class Concept:</strong> {insights.weakest_concept}
          </div>

          {insights.students.length === 0 ? (
            <p className="card-subtitle" style={{ marginTop: 16 }}>
              No attempts recorded yet. Click Load Demo Class or solve a problem in Student mode.
            </p>
          ) : (
            <div className="table-shell" style={{ marginTop: 16 }}>
              <table>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Base</th>
                    <th>Twist 1</th>
                    <th>Twist 2</th>
                    <th>Attempts</th>
                    <th>Diagnostic Status</th>
                  </tr>
                </thead>
                <tbody>
                  {insights.students.map((s) => (
                    <tr key={s.student_name}>
                      <td><strong>{s.student_name}</strong></td>
                      <td>
                        <span className={s.base_solved ? "badge badge-green" : "badge"}>
                          {s.base_solved ? "Solved" : "Pending"}
                        </span>
                      </td>
                      <td>
                        <span className={s.twist1_passed ? "badge badge-green" : "badge"}>
                          {s.twist1_passed ? "Passed" : "Pending"}
                        </span>
                      </td>
                      <td>
                        <span className={s.twist2_adapted ? "badge badge-green" : "badge"}>
                          {s.twist2_adapted ? "Adapted" : "Pending"}
                        </span>
                      </td>
                      <td>{s.attempts_count}</td>
                      <td><span className="badge badge-blue">{s.status_label}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
