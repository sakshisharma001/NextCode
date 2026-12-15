import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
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
        apiFetch(`/api/learning/twists/${slug}`),
        apiFetch(`/api/learning/revision/${slug}`),
      ]);
      if (twistRes.ok) {
        const data = (await twistRes.json()) as TwistSpec;
        setSpec(data);
        setTargetInput(String(data.twist2_default_counterexample_target));
        setNumsInput(data.twist2_default_counterexample_nums.join(", "));
        if (data.twist2_prediction === "yes" || data.twist2_prediction === "no") {
          setPrediction(data.twist2_prediction);
        }
        if (data.twist2_reason) setReason(data.twist2_reason);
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
    const res = await apiFetch(`/api/learning/twists/${slug}/twist1`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ selected_pattern: selectedPattern, ui_lang: uiLang }),
    });
    if (res.ok) {
      setTwist1Result((await res.json()) as Twist1Result);
      void loadData();
    }
  };

  const handleBreakMyCode = async () => {
    setTwist2Error(null);
    setTwist2Result(null);
    if (!prediction || reason.trim().length < 8) {
      setTwist2Error("Enter your prediction and a short reason (8+ chars) first.");
      return;
    }

    const parsedTarget = Number(targetInput.trim());
    const parsedNums = numsInput
      .split(/[,\s]+/)
      .filter(Boolean)
      .map(Number);

    if (Number.isNaN(parsedTarget) || parsedNums.length === 0 || parsedNums.some(Number.isNaN)) {
      setTwist2Error("Enter valid integer target and comma-separated numbers (e.g. -2, 5).");
      return;
    }

    setRunningBreak(true);
    try {
      const res = await apiFetch(`/api/learning/twists/${slug}/break-my-code`, {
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
        setTwist2Error(payload.detail ?? `Runner failed (HTTP ${res.status})`);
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
    return <p className="card-subtitle">Loading twists...</p>;
  }

  const gateUnlocked = prediction !== "" && reason.trim().length >= 8;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div className="twist-box">
        <div className="toolbar" style={{ marginBottom: 6 }}>
          <strong style={{ fontSize: "0.92rem" }}>{spec.twist1_title}</strong>
          {spec.twist1_passed && <span className="badge badge-green">Verified ✓</span>}
        </div>
        <p className="card-subtitle" style={{ marginTop: 8 }}>{spec.twist1_story}</p>

        <div style={{ display: "flex", flexDirection: "column", gap: 6, margin: "12px 0" }}>
          {spec.twist1_options.map((opt) => (
            <label key={opt} className="twist-choice">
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
          className="btn btn-blue btn-sm"
          disabled={!selectedPattern}
          onClick={() => void handleCheckTwist1()}
        >
          Check Pattern
        </button>

        {twist1Result && (
          <div className={`alert ${twist1Result.passed ? "alert-ok" : "alert-err"}`} style={{ marginTop: 10 }}>
            {twist1Result.feedback}
          </div>
        )}
      </div>

      <div className="twist-box">
        <div className="toolbar" style={{ marginBottom: 6 }}>
          <strong style={{ fontSize: "0.92rem" }}>{spec.twist2_title}</strong>
          {spec.twist2_adapted && <span className="badge badge-green">Adapted ✓</span>}
        </div>
        <p className="card-subtitle" style={{ marginTop: 8 }}>{spec.twist2_condition}</p>

        <div className="mapping-grid">
          <label className="field">
            <span>1. Will old logic still pass?</span>
            <select
              className="select"
              value={prediction}
              onChange={(e) => setPrediction(e.target.value as "yes" | "no" | "")}
            >
              <option value="">Select...</option>
              <option value="no">No — It breaks</option>
              <option value="yes">Yes — Still works</option>
            </select>
          </label>

          <label className="field">
            <span>2. Why? (8+ chars)</span>
            <input
              className="input"
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why..."
            />
          </label>
        </div>

        <div className="mapping-grid">
          <label className="field">
            <span>Counterexample Target</span>
            <input className="input" type="text" value={targetInput} onChange={(e) => setTargetInput(e.target.value)} />
          </label>

          <label className="field">
            <span>Counterexample Array</span>
            <input className="input" type="text" value={numsInput} onChange={(e) => setNumsInput(e.target.value)} />
          </label>
        </div>

        <div className="btn-row" style={{ marginTop: 12 }}>
          <button
            type="button"
            className="btn btn-indigo btn-sm"
            disabled={!gateUnlocked || runningBreak}
            onClick={() => void handleBreakMyCode()}
          >
            {runningBreak ? "Testing..." : "Run Break My Code"}
          </button>
          {!gateUnlocked && (
            <span className="brand-sub">Predict &amp; write a reason first to unlock</span>
          )}
        </div>

        {twist2Error && (
          <div className="alert alert-err" style={{ marginTop: 10 }}>
            {twist2Error}
          </div>
        )}

        {twist2Result && (
          <div className={`alert ${twist2Result.broken ? "alert-ok" : "alert-err"}`} style={{ marginTop: 10 }}>
            <div className="btn-row" style={{ marginBottom: 6 }}>
              <span className="badge">Old Algo: {twist2Result.old_algo_output}</span>
              <span className="badge">True Answer: {twist2Result.true_optimal_output}</span>
            </div>
            {twist2Result.feedback}
          </div>
        )}
      </div>

      {revision && (
        <div className="alert alert-info">
          <strong>Next Revision:</strong> {revision.headline} — {revision.recommended_action}
        </div>
      )}
    </div>
  );
}
