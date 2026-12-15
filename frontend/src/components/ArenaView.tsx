import { useEffect, useState } from "react";
import {
  Bot,
  CheckCircle2,
  Clock,
  Coins,
  Cpu,
  Swords,
  Trophy,
  UserCheck,
  XCircle,
} from "lucide-react";
import { apiFetch } from "../lib/api";
import type { DuelMatchResponse, DuelSubmitResponse } from "../types/sheet";

interface ArenaViewProps {
  userName: string;
  onRewardsUpdated: () => void;
  onOpenProblem: (slug: string) => void;
}

export function ArenaView({ userName, onRewardsUpdated, onOpenProblem }: ArenaViewProps) {
  const [searching, setSearching] = useState<boolean>(false);
  const [match, setMatch] = useState<DuelMatchResponse | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [botProgress, setBotProgress] = useState<number>(0);
  const [result, setResult] = useState<DuelSubmitResponse | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!match || result) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
      setBotProgress((p) => (p < 92 ? p + 6 : p));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [match, result]);

  const startMatch = async (mode: "auto" | "bot") => {
    setSearching(true);
    setError(null);
    setMatch(null);
    setResult(null);
    setAnswers({});
    setElapsedSeconds(0);
    setBotProgress(0);

    try {
      await new Promise((r) => setTimeout(r, mode === "auto" ? 1300 : 500));
      const res = await apiFetch(`/api/learning/arena/matchmake?mode=${mode}`, { method: "POST" });
      const payload = (await res.json()) as DuelMatchResponse & { detail?: string };
      if (!res.ok) {
        setError(payload.detail ?? `Matchmaking failed (HTTP ${res.status}).`);
        return;
      }
      setMatch(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error starting duel.");
    } finally {
      setSearching(false);
    }
  };

  const handleSubmit = async () => {
    if (!match) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/learning/arena/${match.match_id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answers: match.questions.map((q) => ({
            question_id: q.question_id,
            selected_option: answers[q.question_id] ?? "",
          })),
          elapsed_seconds: Math.max(1, elapsedSeconds),
        }),
      });
      const payload = (await res.json()) as DuelSubmitResponse & { detail?: string };
      if (!res.ok) {
        setError(payload.detail ?? `Duel submit failed (HTTP ${res.status}).`);
        return;
      }
      setResult(payload);
      onRewardsUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error finishing duel.");
    } finally {
      setSubmitting(false);
    }
  };

  const answeredCount = Object.values(answers).filter(Boolean).length;
  const playerPct = match ? Math.round((answeredCount / match.questions.length) * 100) : 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="lc-card">
        <div className="toolbar" style={{ marginBottom: 0 }}>
          <div>
            <div className="btn-row" style={{ marginBottom: 4 }}>
              <Swords size={18} style={{ color: "var(--lc-amber)" }} />
              <h2 className="card-title" style={{ margin: 0 }}>1v1 Coding &amp; Pattern Arena</h2>
              <span className="badge badge-amber">+50 Win Coins</span>
            </div>
            <p className="card-subtitle" style={{ margin: 0 }}>
              Challenge a random online coder — if no opponent is queued, instant-match against <strong>AlgoBot (Computer)</strong>!
            </p>
          </div>

          <div className="btn-row">
            <button
              type="button"
              className="btn btn-amber btn-sm"
              disabled={searching}
              onClick={() => void startMatch("auto")}
            >
              <Swords size={14} /> {searching ? "Finding Opponent..." : "Find Random Opponent"}
            </button>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              disabled={searching}
              onClick={() => void startMatch("bot")}
            >
              <Bot size={14} /> Challenge Computer
            </button>
          </div>
        </div>
      </div>

      {error && <div className="alert alert-err">{error}</div>}

      {searching && (
        <div className="lc-card centered-card">
          <Cpu size={28} style={{ color: "var(--lc-amber)", marginBottom: 8 }} />
          <h3 className="card-title">Searching for an online opponent...</h3>
          <p className="card-subtitle">Checking active student queue; falling back to AlgoBot if solo.</p>
        </div>
      )}

      {!searching && !match && (
        <div className="lc-card centered-card" style={{ padding: "40px 24px" }}>
          <Swords size={34} style={{ color: "var(--lc-amber)", marginBottom: 10 }} />
          <h3 className="card-title">Ready for a 4-Round Speed Battle?</h3>
          <p className="card-subtitle" style={{ maxWidth: 460, margin: "6px auto 16px" }}>
            Race head-to-head on pattern recognition &amp; edge-case traps. Beat your opponent or Computer to climb the Leaderboard!
          </p>
          <button type="button" className="btn btn-amber" onClick={() => void startMatch("auto")}>
            Start 1v1 Match Now
          </button>
        </div>
      )}

      {match && (
        <>
          <div className="lc-card arena-versus-card">
            <div className="arena-fighter">
              <div className="btn-row">
                <UserCheck size={16} style={{ color: "var(--lc-green)" }} />
                <strong>{userName} (You)</strong>
              </div>
              <div className="funnel-bar-bg">
                <div className="funnel-bar-fill" style={{ width: `${playerPct}%`, background: "var(--lc-green)" }} />
              </div>
              <span className="card-subtitle">{answeredCount}/{match.questions.length} answered</span>
            </div>

            <div className="arena-vs-badge">
              <span>VS</span>
              <span className="badge">
                <Clock size={12} /> {elapsedSeconds}s
              </span>
            </div>

            <div className="arena-fighter">
              <div className="btn-row">
                <Bot size={16} style={{ color: "var(--lc-amber)" }} />
                <strong>{match.opponent_name}</strong>
                <span className="badge badge-blue">
                  {match.opponent_type === "bot" ? "Computer" : "Live Peer"}
                </span>
              </div>
              <div className="funnel-bar-bg">
                <div
                  className="funnel-bar-fill"
                  style={{ width: `${result ? 100 : botProgress}%`, background: "var(--lc-amber)" }}
                />
              </div>
              <span className="card-subtitle">
                {result ? `Final Score: ${result.opponent_score}/${result.total_questions}` : "Solving rounds..."}
              </span>
            </div>
          </div>

          {result && (
            <div className="reward-banner">
              <div>
                <div className="btn-row" style={{ marginBottom: 4 }}>
                  <Trophy size={18} style={{ color: "var(--lc-amber)" }} />
                  <strong style={{ fontSize: "1.05rem" }}>
                    {result.outcome === "win"
                      ? `Victory! You defeated ${result.opponent_name}`
                      : result.outcome === "draw"
                        ? `Draw vs ${result.opponent_name}!`
                        : `${result.opponent_name} edged ahead!`}
                  </strong>
                </div>
                <p className="card-subtitle" style={{ margin: 0 }}>
                  Score: You <strong>{result.player_score}</strong> — <strong>{result.opponent_score}</strong> {result.opponent_name}
                </p>
              </div>
              <div className="btn-row">
                <span className="badge badge-amber"><Coins size={14} /> +{result.coins_earned} Coins</span>
                <span className="badge badge-green">+{result.xp_earned} XP</span>
              </div>
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {match.questions.map((q, idx) => {
              const round = result?.rounds.find((r) => r.question_id === q.question_id);
              return (
                <div key={q.question_id} className="quiz-card">
                  <div className="toolbar" style={{ marginBottom: 0 }}>
                    <div className="btn-row">
                      <strong>Round {idx + 1}: {q.problem_title}</strong>
                      <span className="badge">{q.topic}</span>
                    </div>
                    {result && (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => onOpenProblem(q.problem_slug)}>
                        Practice in IDE
                      </button>
                    )}
                  </div>
                  <div style={{ fontSize: "0.9rem" }}>{q.prompt}</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                    {q.options.map((opt) => {
                      const selected = answers[q.question_id] === opt;
                      let cls = "quiz-option";
                      if (round) {
                        if (opt === round.correct_option) cls = "quiz-option quiz-option-correct";
                        else if (selected && !round.is_correct) cls = "quiz-option quiz-option-wrong";
                      } else if (selected) {
                        cls = "quiz-option quiz-option-selected";
                      }
                      return (
                        <button
                          key={opt}
                          type="button"
                          className={cls}
                          disabled={Boolean(result)}
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.question_id]: opt }))}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {round && (
                    <div className={`alert ${round.is_correct ? "alert-ok" : "alert-err"}`}>
                      <div className="btn-row" style={{ marginBottom: 2 }}>
                        {round.is_correct ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                        <strong>{round.is_correct ? "Round Won" : "Round Missed"}</strong>
                      </div>
                      <div>{round.explanation}</div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {!result && (
            <div className="lc-card toolbar" style={{ marginBottom: 0 }}>
              <span className="card-subtitle" style={{ margin: 0 }}>
                {answeredCount}/{match.questions.length} rounds answered
              </span>
              <button
                type="button"
                className="btn btn-amber"
                disabled={answeredCount < match.questions.length || submitting}
                onClick={() => void handleSubmit()}
              >
                {submitting ? "Scoring..." : "Lock In Answers & Finish Match"}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
