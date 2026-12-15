import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import type { TeacherInsights } from "../types/sheet";

export function TeacherDashboard() {
  const [insights, setInsights] = useState<TeacherInsights | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [seeding, setSeeding] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadInsights = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch("/api/learning/teacher/insights");
      if (!res.ok) {
        setError(`Failed to load teacher insights (HTTP ${res.status})`);
        return;
      }
      setInsights((await res.json()) as TeacherInsights);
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

  if (loading) {
    return (
      <section className="lc-card">
        <p className="card-subtitle">Loading class analytics...</p>
      </section>
    );
  }

  return (
    <section className="lc-card">
      <div className="toolbar" style={{ marginBottom: 0 }}>
        <div>
          <h2 className="card-title">Teacher Concept Insights</h2>
          <p className="card-subtitle">
            Sheet: <strong>{insights?.assigned_sheet_title ?? "Default Sheet"}</strong> • Focus:{" "}
            <code>{insights?.problem_slug ?? "minimum-size-subarray-sum"}</code>
          </p>
        </div>

        <div className="btn-row">
          <button type="button" className="btn btn-soft btn-sm" disabled={seeding} onClick={() => void handleSeedDemo()}>
            {seeding ? "Loading..." : "Load Demo Class"}
          </button>
          <button type="button" className="btn btn-amber btn-sm" onClick={() => void loadInsights()}>
            Refresh
          </button>
        </div>
      </div>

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
              <div className="card-subtitle">Base Solved</div>
            </div>
            <div className="kpi-tile">
              <div className="kpi-value">{insights.twist1_passed_count} / {insights.total_students}</div>
              <div className="card-subtitle">Pattern Recognized (Twist 1)</div>
            </div>
            <div className="kpi-tile">
              <div className="kpi-value">{insights.twist2_adapted_count} / {insights.total_students}</div>
              <div className="card-subtitle">Constraint Adapted (Twist 2)</div>
            </div>
          </div>

          <div className="alert alert-info" style={{ marginTop: 14 }}>
            <strong>Weakest Class Concept:</strong> {insights.weakest_concept}
          </div>

          {insights.students.length === 0 ? (
            <p className="card-subtitle" style={{ marginTop: 16 }}>
              No attempts recorded yet. Click Load Demo Class or solve a problem first.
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
                    <th>Status</th>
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
