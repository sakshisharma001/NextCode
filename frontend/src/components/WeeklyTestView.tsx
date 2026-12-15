import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Coins,
  ExternalLink,
  RefreshCw,
  Sparkles,
  Trophy,
  XCircle,
} from "lucide-react";
import { apiFetch } from "../lib/api";
import type {
  WeeklyTestResponse,
  WeeklyTestSubmitResponse,
} from "../types/sheet";

interface WeeklyTestViewProps {
  onOpenProblem: (slug: string) => void;
  onRewardsUpdated: () => void;
}

export function WeeklyTestView({ onOpenProblem, onRewardsUpdated }: WeeklyTestViewProps) {
  const [testData, setTestData] = useState<WeeklyTestResponse | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitResult, setSubmitResult] = useState<WeeklyTestSubmitResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);

  const loadWeeklyTest = async () => {
    setLoading(true);
    setError(null);
    setSubmitResult(null);
    setAnswers({});
    setElapsedSeconds(0);
    try {
      const res = await apiFetch("/api/learning/weekly-test");
      const payload = (await res.json()) as WeeklyTestResponse & { detail?: string };
      if (!res.ok) {
        setError(payload.detail ?? `Failed to load Weekly Test (HTTP ${res.status}).`);
        return;
      }
      setTestData(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error loading Weekly Test.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadWeeklyTest();
  }, []);

  useEffect(() => {
    if (!testData || submitResult) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [testData, submitResult]);

  const handleSubmit = async () => {
    if (!testData) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch("/api/learning/weekly-test/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answers: testData.questions.map((q) => ({
            question_id: q.question_id,
            selected_option: answers[q.question_id] ?? "",
          })),
        }),
      });
      const payload = (await res.json()) as WeeklyTestSubmitResponse & { detail?: string };
      if (!res.ok) {
        setError(payload.detail ?? `Submit failed (HTTP ${res.status}).`);
        return;
      }
      setSubmitResult(payload);
      onRewardsUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error submitting test.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="lc-card centered-card">
        <p className="card-subtitle">Generating randomized Weekly Revision Test...</p>
      </div>
    );
  }

  if (error || !testData) {
    return (
      <div className="lc-card centered-card">
        <div className="alert alert-err">{error ?? "Could not load Weekly Test."}</div>
        <button type="button" className="btn btn-soft btn-sm" style={{ marginTop: 12 }} onClick={() => void loadWeeklyTest()}>
          Retry
        </button>
      </div>
    );
  }

  const answeredCount = Object.values(answers).filter(Boolean).length;
  const allAnswered = answeredCount === testData.questions.length;
  const mins = String(Math.floor(elapsedSeconds / 60)).padStart(2, "0");
  const secs = String(elapsedSeconds % 60).padStart(2, "0");

  const verdictMap = new Map(submitResult?.results.map((r) => [r.question_id, r]) ?? []);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="lc-card">
        <div className="toolbar" style={{ marginBottom: 0 }}>
          <div>
            <div className="btn-row" style={{ marginBottom: 4 }}>
              <Trophy size={18} style={{ color: "var(--lc-amber)" }} />
              <h2 className="card-title" style={{ margin: 0 }}>
                Weekly Revision Arena ({testData.week_key})
              </h2>
              <span className="badge badge-amber">
                <Coins size={12} /> Win up to +{testData.reward_coins_max} Coins
              </span>
            </div>
            <p className="card-subtitle" style={{ margin: 0 }}>
              Random questions picked from problems you solved ({testData.solved_pool_count} in your solved pool)
              to test pattern recall &amp; constraint twists.
            </p>
          </div>

          <div className="btn-row">
            <span className="badge">
              <Clock size={12} /> {mins}:{secs}
            </span>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => void loadWeeklyTest()}>
              <RefreshCw size={13} /> Shuffle New Test
            </button>
          </div>
        </div>
      </div>

      {submitResult && (
        <div className="reward-banner">
          <div>
            <div className="btn-row" style={{ marginBottom: 4 }}>
              <Sparkles size={18} style={{ color: "var(--lc-amber)" }} />
              <strong style={{ fontSize: "1.05rem" }}>{submitResult.reward_title}</strong>
            </div>
            <p className="card-subtitle" style={{ margin: 0 }}>
              Score: <strong>{submitResult.correct_count}/{submitResult.question_count}</strong> ({submitResult.score_percent}%)
              {submitResult.bonus_unlocked
                ? " · Bonus Chest unlocked for >= 75% accuracy!"
                : " · Score 75%+ next time to unlock the +40 Bonus Coins Chest."}
            </p>
          </div>

          <div className="btn-row">
            <span className="badge badge-amber" style={{ fontSize: "0.86rem", padding: "6px 12px" }}>
              <Coins size={14} /> +{submitResult.coins_earned} Coins
            </span>
            <span className="badge badge-green" style={{ fontSize: "0.86rem", padding: "6px 12px" }}>
              +{submitResult.xp_earned} XP
            </span>
          </div>
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {testData.questions.map((q, idx) => {
          const verdict = verdictMap.get(q.question_id);
          return (
            <div key={q.question_id} className="quiz-card">
              <div className="toolbar" style={{ marginBottom: 0 }}>
                <div className="btn-row">
                  <strong>Q{idx + 1}. {q.problem_title}</strong>
                  <span className={q.difficulty === "Easy" ? "diff-easy" : "diff-medium"}>{q.difficulty}</span>
                  <span className="badge">{q.topic}</span>
                  <span className={q.source_pool === "Your Solved Pool" ? "badge badge-green" : "badge badge-blue"}>
                    {q.source_pool}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => onOpenProblem(q.problem_slug)}
                >
                  Open in IDE <ExternalLink size={12} />
                </button>
              </div>

              <div style={{ fontSize: "0.92rem", lineHeight: 1.55 }}>{q.prompt}</div>

              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {q.options.map((opt) => {
                  const isSelected = answers[q.question_id] === opt;
                  let optClass = "quiz-option";
                  if (verdict) {
                    if (opt === verdict.correct_option) {
                      optClass = "quiz-option quiz-option-correct";
                    } else if (isSelected && !verdict.is_correct) {
                      optClass = "quiz-option quiz-option-wrong";
                    }
                  } else if (isSelected) {
                    optClass = "quiz-option quiz-option-selected";
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      className={optClass}
                      disabled={Boolean(submitResult)}
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.question_id]: opt }))}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {verdict && (
                <div className={`alert ${verdict.is_correct ? "alert-ok" : "alert-err"}`}>
                  <div className="btn-row" style={{ marginBottom: 4 }}>
                    {verdict.is_correct ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                    <strong>{verdict.is_correct ? "Correct (+20 Coins)" : "Incorrect"}</strong>
                  </div>
                  <div>{verdict.explanation}</div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {!submitResult && (
        <div className="lc-card toolbar" style={{ marginBottom: 0 }}>
          <span className="card-subtitle" style={{ margin: 0 }}>
            Answered {answeredCount} / {testData.questions.length} questions
          </span>
          <button
            type="button"
            className="btn btn-amber"
            disabled={!allAnswered || submitting}
            onClick={() => void handleSubmit()}
          >
            {submitting ? "Grading..." : "Submit Weekly Test & Claim Coins"}
          </button>
        </div>
      )}
    </div>
  );
}
