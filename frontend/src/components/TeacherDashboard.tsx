import { useEffect, useState } from "react";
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
      const res = await fetch("/api/learning/teacher/insights");
      if (!res.ok) {
        setError(`Failed to load teacher insights (HTTP ${res.status})`);
        return;
      }
      setInsights((await res.json()) as TeacherInsights);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error loading teacher insights.");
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
      const res = await fetch("/api/learning/teacher/seed-demo", { method: "POST" });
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
      <section className="card">
        <p className="muted">Loading Teacher Concept Insights...</p>
      </section>
    );
  }

  return (
    <section className="card">
      <div className="tracker-header">
        <div>
          <h2>Teacher Concept Insights</h2>
          <p className="muted">
            Assigned Sheet: <strong>{insights?.assigned_sheet_title ?? "Default Verified Sheet"}</strong> •
            Focus Problem: <code>{insights?.problem_slug ?? "minimum-size-subarray-sum"}</code>
          </p>
        </div>

        <div className="button-row">
          <button
            type="button"
            className="btn-secondary"
            disabled={seeding}
            onClick={() => void handleSeedDemo()}
          >
            {seeding ? "Seeding..." : "Load Demo Class Data"}
          </button>
          <button type="button" className="btn-primary" onClick={() => void loadInsights()}>
            Refresh Insights
          </button>
        </div>
      </div>

      {error && (
        <div className="alert-error" role="alert">
          <strong>Error:</strong> {error}
        </div>
      )}

      {insights && (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-num">{insights.base_solved_count} / {insights.total_students}</div>
              <div className="muted">Stage 1: Base Problem Solved</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-num">{insights.twist1_passed_count} / {insights.total_students}</div>
              <div className="muted">Stage 2: Pattern Recognized (Twist 1)</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-num">{insights.twist2_adapted_count} / {insights.total_students}</div>
              <div className="muted">Stage 3: Condition Adapted (Twist 2)</div>
            </div>
          </div>

          <div className="diagnostic-card" style={{ marginTop: 14 }}>
            <strong>Class Concept Bottleneck:</strong> {insights.weakest_concept}
          </div>

          {insights.students.length === 0 ? (
            <p className="muted" style={{ marginTop: 16 }}>
              Abhi koi student attempt DB mein nahi hai. Student flow run karo ya &quot;Load Demo Class Data&quot; click karo.
            </p>
          ) : (
            <div className="table-wrap" style={{ marginTop: 16 }}>
              <table>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Base Solved</th>
                    <th>Twist 1 (Pattern)</th>
                    <th>Twist 2 (Adapted)</th>
                    <th>Attempts</th>
                    <th>Diagnostic Status</th>
                  </tr>
                </thead>
                <tbody>
                  {insights.students.map((s) => (
                    <tr key={s.student_name}>
                      <td><strong>{s.student_name}</strong></td>
                      <td>{s.base_solved ? "Yes ✓" : "No"}</td>
                      <td>{s.twist1_passed ? "Yes ✓" : "No"}</td>
                      <td>{s.twist2_adapted ? "Yes ✓" : "No"}</td>
                      <td>{s.attempts_count}</td>
                      <td><span className="pill">{s.status_label}</span></td>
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
