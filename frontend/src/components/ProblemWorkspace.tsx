import { useEffect, useRef, useState } from "react";
import Editor, { type OnMount } from "@monaco-editor/react";
import { InterviewTwistPanel } from "./InterviewTwistPanel";
import type {
  ApproachReviewResult,
  DryRunStep,
  ExecutionRunResult,
  LanguagesStatusResponse,
  LineDoubtResult,
  ProblemDetail,
  SubmissionResult,
  SupportedLanguage,
  UiLanguage,
} from "../types/sheet";

interface ProblemWorkspaceProps {
  slug: string;
  onBack: () => void;
}

const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
  cpp: "C++",
  java: "Java",
  python: "Python",
  javascript: "JavaScript",
};

const MONACO_LANGUAGE_MAP: Record<SupportedLanguage, string> = {
  cpp: "cpp",
  java: "java",
  python: "python",
  javascript: "javascript",
};

export function ProblemWorkspace({ slug, onBack }: ProblemWorkspaceProps) {
  const [problem, setProblem] = useState<ProblemDetail | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [language, setLanguage] = useState<SupportedLanguage>("python");
  const [uiLang, setUiLang] = useState<UiLanguage>("en");
  const [activeTab, setActiveTab] = useState<"code" | "twist">("code");
  const [drafts, setDrafts] = useState<Record<SupportedLanguage, string>>({
    cpp: "",
    java: "",
    python: "",
    javascript: "",
  });
  const [draftStatus, setDraftStatus] = useState<string>("Ready");

  const [runnerStatus, setRunnerStatus] = useState<LanguagesStatusResponse | null>(null);
  const [stdin, setStdin] = useState<string>("");
  const [running, setRunning] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [runResult, setRunResult] = useState<ExecutionRunResult | null>(null);
  const [submitResult, setSubmitResult] = useState<SubmissionResult | null>(null);
  const [submissions, setSubmissions] = useState<SubmissionResult[]>([]);
  const [execError, setExecError] = useState<string | null>(null);

  // Day 9: Dry Run & Monaco Line-Select Doubt
  const [dryRunSteps, setDryRunSteps] = useState<DryRunStep[]>([]);
  const [dryRunIdx, setDryRunIdx] = useState<number>(0);
  const [selection, setSelection] = useState<{
    startLine: number;
    endLine: number;
    selectedCode: string;
  }>({ startLine: 1, endLine: 1, selectedCode: "" });
  const [doubtQuestion, setDoubtQuestion] = useState<string>("");
  const [doubtResult, setDoubtResult] = useState<LineDoubtResult | null>(null);
  const [askingDoubt, setAskingDoubt] = useState<boolean>(false);

  // Day 10: Accepted Approach Review
  const [approachReview, setApproachReview] = useState<ApproachReviewResult | null>(null);

  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    const loadWorkspace = async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const [probRes, langRes, subRes] = await Promise.all([
          fetch(`/api/problems/${slug}`),
          fetch("/api/execute/languages"),
          fetch(`/api/execute/submissions/${slug}`),
        ]);

        if (!probRes.ok) {
          const err = (await probRes.json()) as { detail?: string };
          if (active) {
            setLoadError(err.detail ?? `Failed to load problem (HTTP ${probRes.status})`);
          }
          return;
        }

        const probData = (await probRes.json()) as ProblemDetail;
        if (active) {
          setProblem(probData);
          setDrafts(probData.drafts);
          setStdin(probData.sample_stdin);
        }

        if (langRes.ok && active) {
          const langData = (await langRes.json()) as LanguagesStatusResponse;
          setRunnerStatus(langData);
        }

        if (subRes.ok && active) {
          const subData = (await subRes.json()) as SubmissionResult[];
          setSubmissions(subData);
        }
      } catch (err) {
        if (active) {
          setLoadError(err instanceof Error ? err.message : "Failed to load workspace.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void loadWorkspace();
    return () => {
      active = false;
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [slug]);

  const fetchDryRun = async (failingInput: string, targetUiLang: UiLanguage) => {
    try {
      const res = await fetch(`/api/problems/${slug}/dry-run`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ failing_input: failingInput, ui_lang: targetUiLang }),
      });
      if (res.ok) {
        const data = (await res.json()) as { steps: DryRunStep[] };
        setDryRunSteps(data.steps);
        setDryRunIdx(0);
      }
    } catch {
      // Optional diagnostic panel; ignore network errors silently.
    }
  };

  const fetchApproachReview = async (
    targetLang: SupportedLanguage,
    code: string,
    targetUiLang: UiLanguage
  ) => {
    try {
      const res = await fetch(`/api/problems/${slug}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: targetLang,
          source_code: code,
          ui_lang: targetUiLang,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as ApproachReviewResult;
        setApproachReview(data);
      }
    } catch {
      // Optional review panel.
    }
  };

  const handleUiLangChange = (nextLang: UiLanguage) => {
    setUiLang(nextLang);
    if (submitResult?.verdict === "Wrong Answer") {
      void fetchDryRun(submitResult.failing_input, nextLang);
    }
    if (submitResult?.verdict === "Accepted") {
      void fetchApproachReview(language, drafts[language], nextLang);
    }
  };

  const handleEditorMount: OnMount = (editor) => {
    editor.onDidChangeCursorSelection((event) => {
      const model = editor.getModel();
      if (!model) return;
      const sel = event.selection;
      const selectedCode = model.getValueInRange(sel) || model.getLineContent(sel.startLineNumber);
      setSelection({
        startLine: sel.startLineNumber,
        endLine: sel.endLineNumber,
        selectedCode,
      });
    });
  };

  const handleAskDoubt = async () => {
    setAskingDoubt(true);
    try {
      const res = await fetch(`/api/problems/${slug}/doubt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language,
          start_line: selection.startLine,
          end_line: selection.endLine,
          selected_code: selection.selectedCode,
          question_text: doubtQuestion,
          ui_lang: uiLang,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as LineDoubtResult;
        setDoubtResult(data);
      }
    } finally {
      setAskingDoubt(false);
    }
  };

  const persistDraft = async (lang: SupportedLanguage, code: string) => {
    setDraftStatus("Saving draft...");
    try {
      const res = await fetch(`/api/problems/${slug}/drafts/${lang}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      if (res.ok) {
        setDraftStatus("Draft saved ✓");
      } else {
        setDraftStatus("Draft save failed (DB offline)");
      }
    } catch {
      setDraftStatus("Draft save failed");
    }
  };

  const handleCodeChange = (value: string | undefined) => {
    const nextCode = value ?? "";
    setDrafts((prev) => ({ ...prev, [language]: nextCode }));
    setDraftStatus("Unsaved...");

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    const targetLang = language;
    saveTimerRef.current = window.setTimeout(() => {
      void persistDraft(targetLang, nextCode);
    }, 600);
  };

  const handleResetStarter = () => {
    if (!problem) return;
    const starter = problem.starter_code[language];
    setDrafts((prev) => ({ ...prev, [language]: starter }));
    void persistDraft(language, starter);
  };

  const handleRun = async () => {
    setRunning(true);
    setExecError(null);
    setRunResult(null);
    setSubmitResult(null);
    setDryRunSteps([]);
    setApproachReview(null);
    try {
      const res = await fetch("/api/execute/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          problem_slug: slug,
          language,
          source_code: drafts[language],
          stdin,
        }),
      });
      const payload = (await res.json()) as ExecutionRunResult & { detail?: string };
      if (!res.ok) {
        setExecError(payload.detail ?? `Execution failed (HTTP ${res.status})`);
        return;
      }
      setRunResult(payload);
    } catch (err) {
      setExecError(err instanceof Error ? err.message : "Network error while calling /execute/run.");
    } finally {
      setRunning(false);
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setExecError(null);
    setRunResult(null);
    setSubmitResult(null);
    setDryRunSteps([]);
    setApproachReview(null);
    try {
      const code = drafts[language];
      const res = await fetch("/api/execute/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          problem_slug: slug,
          language,
          source_code: code,
        }),
      });
      const payload = (await res.json()) as SubmissionResult & { detail?: string };
      if (!res.ok) {
        setExecError(payload.detail ?? `Submission failed (HTTP ${res.status})`);
        return;
      }
      setSubmitResult(payload);
      setSubmissions((prev) => [payload, ...prev]);

      if (payload.verdict === "Wrong Answer") {
        void fetchDryRun(payload.failing_input, uiLang);
      } else if (payload.verdict === "Accepted") {
        void fetchApproachReview(language, code, uiLang);
      }
    } catch (err) {
      setExecError(err instanceof Error ? err.message : "Network error while calling /execute/submit.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <section className="card">
        <p className="muted">Loading problem workspace...</p>
      </section>
    );
  }

  if (loadError || !problem) {
    return (
      <section className="card">
        <div className="alert-error">{loadError ?? "Problem not found."}</div>
        <button type="button" className="btn-secondary" style={{ marginTop: 12 }} onClick={onBack}>
          ← Back to Sheet
        </button>
      </section>
    );
  }

  const currentLangInfo = runnerStatus?.languages.find((l) => l.language === language);
  const busy = running || submitting;
  const activeStep = dryRunSteps[dryRunIdx];

  return (
    <section className="card">
      <div className="workspace-topbar">
        <div className="button-row" style={{ alignItems: "center" }}>
          <button type="button" className="btn-secondary" onClick={onBack}>
            ← Back to Sheet
          </button>
          <div>
            <h2 style={{ margin: 0 }}>{problem.title}</h2>
            <p className="muted">
              {problem.topic} • {problem.difficulty}
            </p>
          </div>
        </div>

        <div className="workspace-controls">
          <div className="lang-toggle" role="group" aria-label="Explanation language">
            <button
              type="button"
              className={uiLang === "en" ? "btn-small btn-small-active" : "btn-small"}
              onClick={() => handleUiLangChange("en")}
            >
              English
            </button>
            <button
              type="button"
              className={uiLang === "hinglish" ? "btn-small btn-small-active" : "btn-small"}
              onClick={() => handleUiLangChange("hinglish")}
            >
              Hinglish
            </button>
          </div>

          <span
            className={runnerStatus?.runner_reachable ? "pill pill-ok" : "pill pill-warn"}
            title={runnerStatus?.detail ?? undefined}
          >
            {runnerStatus?.runner_reachable
              ? `Judge0 Ready${currentLangInfo?.judge0_id ? ` (ID ${currentLangInfo.judge0_id})` : ""}`
              : "Judge0 Runner Offline"}
          </span>

          <select
            className="compact-select"
            value={language}
            onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
            aria-label="Select programming language"
          >
            {(Object.keys(LANGUAGE_LABELS) as SupportedLanguage[]).map((langKey) => (
              <option key={langKey} value={langKey}>
                {LANGUAGE_LABELS[langKey]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="workspace-tabs">
        <button
          type="button"
          className={activeTab === "code" ? "btn-primary" : "btn-secondary"}
          onClick={() => setActiveTab("code")}
        >
          Problem &amp; Code
        </button>
        <button
          type="button"
          className={activeTab === "twist" ? "btn-primary" : "btn-secondary"}
          onClick={() => setActiveTab("twist")}
        >
          Interview Twist &amp; Revision
        </button>
      </div>

      {activeTab === "twist" ? (
        <div style={{ marginTop: 16 }}>
          <InterviewTwistPanel slug={slug} language={language} uiLang={uiLang} />
        </div>
      ) : (
      <div className="workspace-grid">
        <div className="problem-pane">
          <p className="statement">{problem.statement}</p>

          <h3>Examples</h3>
          {problem.examples.map((ex, idx) => (
            <div key={idx} className="example-box">
              <div><strong>Input:</strong> <code>{ex.input}</code></div>
              <div><strong>Output:</strong> <code>{ex.output}</code></div>
              <div className="muted">{ex.explanation}</div>
            </div>
          ))}

          <h3>Constraints</h3>
          <ul className="constraints-list">
            {problem.constraints.map((c) => (
              <li key={c}><code>{c}</code></li>
            ))}
          </ul>

          <div className="stdin-box">
            <label className="field">
              <span>Run Input (stdin: target / n / nums)</span>
              <textarea
                rows={4}
                value={stdin}
                onChange={(e) => setStdin(e.target.value)}
              />
            </label>
          </div>

          {submissions.length > 0 && (
            <div className="history-box">
              <h3>Recent Submissions</h3>
              <ul className="history-list">
                {submissions.slice(0, 5).map((item, idx) => (
                  <li key={item.id ?? `local-${idx}`} className="history-item">
                    <span className={item.verdict === "Accepted" ? "verdict-ac" : "verdict-fail"}>
                      {item.verdict}
                    </span>
                    <span className="muted">
                      {LANGUAGE_LABELS[item.language]} • {item.passed_count}/{item.total_count}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="editor-pane">
          <div className="editor-toolbar">
            <span className="muted">{draftStatus}</span>
            <div className="button-row">
              <button type="button" className="btn-secondary" onClick={handleResetStarter} disabled={busy}>
                Reset Starter
              </button>
              <button
                type="button"
                className="btn-secondary"
                disabled={busy}
                onClick={() => void handleRun()}
              >
                {running ? "Running..." : "Run Code"}
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={busy}
                onClick={() => void handleSubmit()}
              >
                {submitting ? "Grading..." : "Submit"}
              </button>
            </div>
          </div>

          <div className="monaco-wrap">
            <Editor
              height="360px"
              language={MONACO_LANGUAGE_MAP[language]}
              value={drafts[language]}
              onChange={handleCodeChange}
              onMount={handleEditorMount}
              theme="vs-light"
              options={{
                minimap: { enabled: false },
                fontSize: 14,
                scrollBeyondLastLine: false,
                automaticLayout: true,
              }}
            />
          </div>

          <div className="doubt-bar">
            <span className="pill">
              Selected: Line {selection.startLine}
              {selection.endLine !== selection.startLine ? `–${selection.endLine}` : ""}
            </span>
            <input
              type="text"
              className="notes-input"
              value={doubtQuestion}
              onChange={(e) => setDoubtQuestion(e.target.value)}
              placeholder="Optional doubt on selected line(s)..."
            />
            <button
              type="button"
              className="btn-secondary"
              disabled={askingDoubt}
              onClick={() => void handleAskDoubt()}
            >
              {askingDoubt ? "Checking..." : "Ask Doubt"}
            </button>
          </div>

          {doubtResult && (
            <div className="diagnostic-card">
              <div className="meta-strip">
                <strong>Line {doubtResult.start_line}–{doubtResult.end_line} Doubt</strong>
                <span className="pill">{doubtResult.topic_tag}</span>
              </div>
              <p className="diagnostic-text">{doubtResult.explanation}</p>
              <p className="diagnostic-tip"><strong>Tip:</strong> {doubtResult.tip}</p>
            </div>
          )}

          {execError && (
            <div className="alert-error" role="alert">
              <strong>Execution Error:</strong> {execError}
            </div>
          )}

          {runResult && (
            <div className="output-panel">
              <div className="meta-strip">
                <span className="pill"><strong>Run Status:</strong> {runResult.status_description}</span>
                <span className="pill"><strong>Runner:</strong> {runResult.judge0_language_name}</span>
                {runResult.time && <span className="pill"><strong>Time:</strong> {runResult.time}s</span>}
              </div>
              {runResult.compile_output && (
                <pre className="output-pre output-err">{runResult.compile_output}</pre>
              )}
              {runResult.stderr && (
                <pre className="output-pre output-err">{runResult.stderr}</pre>
              )}
              {runResult.stdout && (
                <pre className="output-pre">{runResult.stdout}</pre>
              )}
            </div>
          )}

          {submitResult && (
            <div
              className={
                submitResult.verdict === "Accepted"
                  ? "verdict-card verdict-card-ac"
                  : "verdict-card verdict-card-fail"
              }
            >
              <div className="meta-strip">
                <strong>{submitResult.verdict}</strong>
                <span className="pill">
                  Passed {submitResult.passed_count} / {submitResult.total_count} test cases
                </span>
                {!submitResult.saved_to_db && (
                  <span className="pill pill-warn">Not saved to DB (PostgreSQL offline)</span>
                )}
              </div>

              {submitResult.failing_input && (
                <div className="failing-grid">
                  <div><strong>Input:</strong> <code>{submitResult.failing_input}</code></div>
                  <div><strong>Expected:</strong> <code>{submitResult.expected_output}</code></div>
                  <div><strong>Actual:</strong> <code>{submitResult.actual_output || "—"}</code></div>
                </div>
              )}

              {submitResult.error_output && (
                <pre className="output-pre output-err">{submitResult.error_output}</pre>
              )}
            </div>
          )}

          {activeStep && (
            <div className="diagnostic-card">
              <div className="editor-toolbar">
                <strong>
                  Dry Run Stepper ({dryRunIdx + 1} / {dryRunSteps.length})
                </strong>
                <div className="button-row">
                  <button
                    type="button"
                    className="btn-small"
                    disabled={dryRunIdx === 0}
                    onClick={() => setDryRunIdx((i) => Math.max(0, i - 1))}
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    className="btn-small"
                    disabled={dryRunIdx >= dryRunSteps.length - 1}
                    onClick={() => setDryRunIdx((i) => Math.min(dryRunSteps.length - 1, i + 1))}
                  >
                    Next
                  </button>
                  <button type="button" className="btn-small" onClick={() => setDryRunIdx(0)}>
                    Reset
                  </button>
                </div>
              </div>
              <div className="meta-strip" style={{ marginTop: 8 }}>
                <span className="pill"><strong>left:</strong> {activeStep.left}</span>
                <span className="pill"><strong>right:</strong> {activeStep.right}</span>
                <span className="pill"><strong>window_sum:</strong> {activeStep.window_sum}</span>
                <span className="pill"><strong>best_len:</strong> {activeStep.best_len}</span>
              </div>
              <p className="diagnostic-text">{activeStep.explanation}</p>
            </div>
          )}

          {approachReview && (
            <div className="review-card">
              <div className="meta-strip">
                <strong>Approach Review: {approachReview.detected_approach}</strong>
                <span className="pill"><strong>Time:</strong> {approachReview.time_complexity}</span>
                <span className="pill"><strong>Space:</strong> {approachReview.space_complexity}</span>
              </div>
              <p className="diagnostic-text">{approachReview.summary}</p>
              <p className="diagnostic-text"><strong>Trade-offs:</strong> {approachReview.tradeoffs}</p>
              <p className="diagnostic-tip"><strong>Better / Next:</strong> {approachReview.better_approach}</p>
            </div>
          )}
        </div>
      </div>
      )}
    </section>
  );
}
