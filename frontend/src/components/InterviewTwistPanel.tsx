import { useEffect, useState } from "react";
import type {
  RevisionTask,
  SupportedLanguage,
  Twist1Result,
  Twist2Result,
  TwistSpec,
  UiLanguage,
} from "../types/sheet";

interface InterviewTwistPanelProps {
  slug: string;
  language: SupportedLanguage;
  uiLang: UiLanguage;
}

export function InterviewTwistPanel({ slug, language, uiLang }: InterviewTwistPanelProps) {
  const [spec, setSpec] = useState<TwistSpec | null>(null);
  const [selectedPattern, setSelectedPattern] = useState<string>("");
  const [twist1Result, setTwist1Result] = useState<Twist1Result | null>(null);

  const [prediction, setPrediction] = useState<"yes" | "no" | "">("");
  const [reason, setReason] = useState<string>("");
  const [targetInput, setTargetInput] = useState<string>("4");
  const [numsInput, setNumsInput] = useState<string>("-2, 5");
  const [twist2Result, setTwist2Result] = useState<Twist2Result | null>(null);
  const [twist2Error, setTwist2Error] = useState<string | null>(null);
  const [runningBreak, setRunningBreak] = useState<boolean>(false);

  const [revision, setRevision] = useState<RevisionTask | null>(null);

  const loadData = async () => {
    try {
      const [twistRes, revRes] = await Promise.all([
        fetch(`/api/learning/twists/${slug}`),
        fetch(`/api/learning/revision/${slug}`),
      ]);
      if (twistRes.ok) {
        const data = (await twistRes.json()) as TwistSpec;
        setSpec(data);
        setTargetInput(String(data.twist2_default_counterexample_target));
        setNumsInput(data.twist2_default_counterexample_nums.join(", "));
        if (data.twist2_prediction === "yes" || data.twist2_prediction === "no") {
          setPrediction(data.twist2_prediction);
        }
        if (data.twist2_reason) {
          setReason(data.twist2_reason);
        }
      }
      if (revRes.ok) {
        setRevision((await revRes.json()) as RevisionTask);
      }
    } catch {
      // Handled gracefully.
    }
  };

  useEffect(() => {
    void loadData();
  }, [slug]);

  const handleCheckTwist1 = async () => {
    if (!selectedPattern) return;
    const res = await fetch(`/api/learning/twists/${slug}/twist1`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ selected_pattern: selectedPattern, ui_lang: uiLang }),
    });
    if (res.ok) {
      const data = (await res.json()) as Twist1Result;
      setTwist1Result(data);
      void loadData();
    }
  };

  const handleBreakMyCode = async () => {
    setTwist2Error(null);
    setTwist2Result(null);
    if (!prediction) {
      setTwist2Error("Pehle prediction select karo (Yes ya No).");
      return;
    }
    if (reason.trim().length < 8) {
      setTwist2Error("Kam se kam 1 line ka reason likho (8+ characters).");
      return;
    }

    const parsedTarget = Number(targetInput.trim());
    const parsedNums = numsInput
      .split(/[,\s]+/)
      .filter(Boolean)
      .map(Number);

    if (Number.isNaN(parsedTarget) || parsedNums.length === 0 || parsedNums.some(Number.isNaN)) {
      setTwist2Error("Valid integer target aur comma-separated numbers daalo (e.g. -2, 5).");
      return;
    }

    setRunningBreak(true);
    try {
      const res = await fetch(`/api/learning/twists/${slug}/break-my-code`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prediction,
          reason: reason.trim(),
          target: parsedTarget,
          nums: parsedNums,
          language,
          ui_lang: uiLang,
        }),
      });
      const payload = (await res.json()) as Twist2Result & { detail?: string };
      if (!res.ok) {
        setTwist2Error(payload.detail ?? `Break My Code failed (HTTP ${res.status})`);
        return;
      }
      setTwist2Result(payload);
      void loadData();
    } catch (err) {
      setTwist2Error(err instanceof Error ? err.message : "Network error.");
    } finally {
      setRunningBreak(false);
    }
  };

  if (!spec) {
    return <p className="muted">Loading Interview Twists...</p>;
  }

  const gateUnlocked = prediction !== "" && reason.trim().length >= 8;

  return (
    <div className="twist-stack">
      <div className="twist-card">
        <div className="meta-strip" style={{ justifyContent: "space-between" }}>
          <h3 style={{ margin: 0 }}>{spec.twist1_title}</h3>
          {spec.twist1_passed && <span className="pill pill-ok">Pattern Verified ✓</span>}
        </div>
        <p className="diagnostic-text">{spec.twist1_story}</p>

        <div className="twist-options">
          {spec.twist1_options.map((opt) => (
            <label key={opt} className="twist-option">
              <input
                type="radio"
                name="twist1-pattern"
                value={opt}
                checked={selectedPattern === opt}
                onChange={(e) => setSelectedPattern(e.target.value)}
              />
              <span>{opt}</span>
            </label>
          ))}
        </div>

        <button
          type="button"
          className="btn-primary"
          disabled={!selectedPattern}
          onClick={() => void handleCheckTwist1()}
        >
          Verify Pattern
        </button>

        {twist1Result && (
          <div className={twist1Result.passed ? "verdict-card verdict-card-ac" : "verdict-card verdict-card-fail"} style={{ marginTop: 12 }}>
            {twist1Result.feedback}
          </div>
        )}
      </div>

      <div className="twist-card">
        <div className="meta-strip" style={{ justifyContent: "space-between" }}>
          <h3 style={{ margin: 0 }}>{spec.twist2_title}</h3>
          {spec.twist2_adapted && <span className="pill pill-ok">Adapted ✓</span>}
        </div>
        <p className="diagnostic-text">{spec.twist2_condition}</p>

        <div className="mapping-grid" style={{ marginTop: 12 }}>
          <label className="field">
            <span>Step 1: Will old Sliding Window still work?</span>
            <select value={prediction} onChange={(e) => setPrediction(e.target.value as "yes" | "no" | "")}>
              <option value="">-- Predict First --</option>
              <option value="no">No — It can give Wrong Answer</option>
              <option value="yes">Yes — It will still work</option>
            </select>
          </label>

          <label className="field">
            <span>Step 2: Why? (Predict before running)</span>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Negatives break monotonic sum..."
            />
          </label>
        </div>

        <div className="mapping-grid" style={{ marginTop: 12 }}>
          <label className="field">
            <span>Counterexample Target</span>
            <input
              type="text"
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
            />
          </label>

          <label className="field">
            <span>Counterexample Array (nums)</span>
            <input
              type="text"
              value={numsInput}
              onChange={(e) => setNumsInput(e.target.value)}
            />
          </label>
        </div>

        <div className="button-row" style={{ marginTop: 12 }}>
          <button
            type="button"
            className="btn-primary"
            disabled={!gateUnlocked || runningBreak}
            onClick={() => void handleBreakMyCode()}
          >
            {runningBreak ? "Running on Judge0..." : "Run Break My Code"}
          </button>
          {!gateUnlocked && (
            <span className="muted" style={{ alignSelf: "center" }}>
              Fill prediction &amp; reason (8+ chars) to unlock runner.
            </span>
          )}
        </div>

        {twist2Error && (
          <div className="alert-error" role="alert">
            <strong>Break My Code Error:</strong> {twist2Error}
          </div>
        )}

        {twist2Result && (
          <div
            className={twist2Result.broken ? "verdict-card verdict-card-ac" : "verdict-card verdict-card-fail"}
            style={{ marginTop: 12 }}
          >
            <div className="meta-strip">
              <span className="pill"><strong>Old Sliding Window:</strong> {twist2Result.old_algo_output}</span>
              <span className="pill"><strong>True Answer (Negatives Allowed):</strong> {twist2Result.true_optimal_output}</span>
            </div>
            <p className="diagnostic-text">{twist2Result.feedback}</p>
          </div>
        )}
      </div>

      {revision && (
        <div className="diagnostic-card">
          <div className="meta-strip">
            <strong>Next Revision Task</strong>
            <span className="pill">Priority: {revision.priority.toUpperCase()}</span>
          </div>
          <p className="diagnostic-text"><strong>{revision.headline}</strong> — {revision.reason}</p>
          <p className="diagnostic-tip"><strong>Action:</strong> {revision.recommended_action}</p>
        </div>
      )}
    </div>
  );
}
