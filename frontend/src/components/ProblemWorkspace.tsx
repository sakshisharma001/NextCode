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
  sheetRowId?: number | null;
  initialTab?: "description" | "submissions" | "twist";
  onSheetSynced?: () => void;
  onBack: () => void;
}

const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
  python: "Python",
  cpp: "C++",
  java: "Java",
  javascript: "JavaScript",
};

const MONACO_LANGUAGE_MAP: Record<SupportedLanguage, string> = {
  cpp: "cpp",
  java: "java",
  python: "python",
  javascript: "javascript",
};

export function ProblemWorkspace({
  slug,
  sheetRowId = null,
  initialTab = "description",
  onSheetSynced,
  onBack,
}: ProblemWorkspaceProps) {
  const [problem, setProblem] = useState<ProblemDetail | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [language, setLanguage] = useState<SupportedLanguage>("python");
  const [uiLang, setUiLang] = useState<UiLanguage>("en");
  const [leftTab, setLeftTab] = useState<"description" | "submissions" | "twist">(initialTab);
  const [consoleTab, setConsoleTab] = useState<"input" | "result" | "dryrun" | "review">("input");

  const [drafts, setDrafts] = useState<Record<SupportedLanguage, string>>({
    cpp: "",
    java: "",
    python: "",
    javascript: "",
  });
  const [draftStatus, setDraftStatus] = useState<string>("Saved");

  const [runnerStatus, setRunnerStatus] = useState<LanguagesStatusResponse | null>(null);
  const [stdin, setStdin] = useState<string>("");
  const [running, setRunning] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [runResult, setRunResult] = useState<ExecutionRunResult | null>(null);
  const [submitResult, setSubmitResult] = useState<SubmissionResult | null>(null);
  const [submissions, setSubmissions] = useState<SubmissionResult[]>([]);
  const [execError, setExecError] = useState<string | null>(null);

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
  const [doubtSaved, setDoubtSaved] = useState<boolean>(false);
  const [doubtsCount, setDoubtsCount] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [timerActive, setTimerActive] = useState<boolean>(true);
  const [approachReview, setApproachReview] = useState<ApproachReviewResult | null>(null);

  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setLeftTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setElapsedSeconds(0);
    setTimerActive(true);
    setDoubtsCount(0);
  }, [slug]);

  useEffect(() => {
    if (!timerActive) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((sec) => sec + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerActive]);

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
          if (active) setLoadError(err.detail ?? `Failed to load problem (HTTP ${probRes.status})`);
          return;
        }

        const probData = (await probRes.json()) as ProblemDetail;
        if (active) {
          setProblem(probData);
          setDrafts(probData.drafts);
          setStdin(probData.sample_stdin);
        }

        if (langRes.ok && active) {
          setRunnerStatus((await langRes.json()) as LanguagesStatusResponse);
        }
        if (subRes.ok && active) {
          setSubmissions((await subRes.json()) as SubmissionResult[]);
        }
      } catch (err) {
        if (active) setLoadError(err instanceof Error ? err.message : "Failed to load workspace.");
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadWorkspace();
    return () => {
      active = false;
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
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
      // Optional.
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
        body: JSON.stringify({ language: targetLang, source_code: code, ui_lang: targetUiLang }),
      });
      if (res.ok) {
        setApproachReview((await res.json()) as ApproachReviewResult);
      }
    } catch {
      // Optional.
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
    setDoubtSaved(false);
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
        setDoubtResult((await res.json()) as LineDoubtResult);
        setDoubtsCount((c) => c + 1);
      }
    } finally {
      setAskingDoubt(false);
    }
  };

  const handleSaveDoubtToNote = async () => {
    if (!sheetRowId || !doubtResult) return;
    const noteText = `[L${doubtResult.start_line}-${doubtResult.end_line} ${doubtResult.topic_tag}] ${doubtResult.tip}`;
    const res = await fetch(`/api/sheets/rows/${sheetRowId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notes: noteText }),
    });
    if (res.ok) {
      setDoubtSaved(true);
      onSheetSynced?.();
    }
  };

  const persistDraft = async (lang: SupportedLanguage, code: string) => {
    setDraftStatus("Saving...");
    try {
      const res = await fetch(`/api/problems/${slug}/drafts/${lang}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      setDraftStatus(res.ok ? "Draft saved" : "Local only (DB offline)");
    } catch {
      setDraftStatus("Save failed");
    }
  };

  const handleCodeChange = (value: string | undefined) => {
    const nextCode = value ?? "";
    setDrafts((prev) => ({ ...prev, [language]: nextCode }));
    setDraftStatus("Typing...");

    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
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
    setConsoleTab("result");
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
        setExecError(payload.detail ?? `Run failed (HTTP ${res.status})`);
        return;
      }
      setRunResult(payload);
    } catch (err) {
      setExecError(err instanceof Error ? err.message : "Network error.");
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
    setConsoleTab("result");
    try {
      const code = drafts[language];
      const res = await fetch("/api/execute/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ problem_slug: slug, language, source_code: code }),
      });
      const payload = (await res.json()) as SubmissionResult & { detail?: string };
      if (!res.ok) {
        setExecError(payload.detail ?? `Submit failed (HTTP ${res.status})`);
        return;
      }
      setSubmitResult(payload);
      setSubmissions((prev) => [payload, ...prev]);
      onSheetSynced?.();

      if (payload.verdict === "Wrong Answer") {
        void fetchDryRun(payload.failing_input, uiLang);
      } else if (payload.verdict === "Accepted") {
        setTimerActive(false);
        void fetchApproachReview(language, code, uiLang);
      }
    } catch (err) {
      setExecError(err instanceof Error ? err.message : "Network error.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="apple-card centered-card">
        <p className="card-subtitle">Opening workspace...</p>
      </div>
    );
  }

  if (loadError || !problem) {
    return (
      <div className="apple-card centered-card">
        <div className="alert alert-err">{loadError ?? "Problem not found."}</div>
        <button type="button" className="btn btn-soft btn-sm" style={{ marginTop: 12 }} onClick={onBack}>
          ← Back to Sheet
        </button>
      </div>
    );
  }

  const currentLangInfo = runnerStatus?.languages.find((l) => l.language === language);
  const busy = running || submitting;
  const activeStep = dryRunSteps[dryRunIdx];
  const diffBadgeClass = problem.difficulty === "Easy" ? "badge badge-green" : "badge badge-amber";
  const mins = String(Math.floor(elapsedSeconds / 60)).padStart(2, "0");
  const secs = String(elapsedSeconds % 60).padStart(2, "0");

  return (
    <section className="ide-shell">
      <div className="ide-header">
        <div className="btn-row">
          <button type="button" className="btn btn-soft btn-sm" onClick={onBack}>
            ← Sheet
          </button>
          <strong style={{ fontSize: "1.02rem" }}>{problem.title}</strong>
          <span className={diffBadgeClass}>{problem.difficulty}</span>
          <span className="badge">{problem.topic}</span>
          <span className="badge">{mins}:{secs}</span>
          {doubtsCount > 0 && <span className="badge badge-blue">Doubts: {doubtsCount}</span>}
        </div>

        <div className="btn-row">
          <span className="status-pill" title={runnerStatus?.detail ?? undefined}>
            <span className={runnerStatus?.runner_reachable ? "dot dot-green" : "dot dot-amber"} />
            {runnerStatus?.runner_reachable
              ? `Runner Ready${currentLangInfo?.judge0_id ? ` · #${currentLangInfo.judge0_id}` : ""}`
              : "Sandbox Offline"}
          </span>

          <select
            className="select-compact"
            value={language}
            onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
            aria-label="Programming language"
          >
            {(Object.keys(LANGUAGE_LABELS) as SupportedLanguage[]).map((langKey) => (
              <option key={langKey} value={langKey}>
                {LANGUAGE_LABELS[langKey]}
              </option>
            ))}
          </select>

          <button type="button" className="btn btn-soft btn-sm" onClick={handleResetStarter} disabled={busy}>
            Reset
          </button>
          <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => void handleRun()}>
            {running ? "Running..." : "Run"}
          </button>
          <button type="button" className="btn btn-blue btn-sm" disabled={busy} onClick={() => void handleSubmit()}>
            {submitting ? "Grading..." : "Submit"}
          </button>
        </div>
      </div>

      <div className="ide-split">
        <div className="ide-left">
          <div className="segmented" style={{ alignSelf: "flex-start" }}>
            <button
              type="button"
              className={leftTab === "description" ? "seg-btn seg-btn-active" : "seg-btn"}
              onClick={() => setLeftTab("description")}
            >
              Description
            </button>
            <button
              type="button"
              className={leftTab === "submissions" ? "seg-btn seg-btn-active" : "seg-btn"}
              onClick={() => setLeftTab("submissions")}
            >
              Submissions ({submissions.length})
            </button>
            <button
              type="button"
              className={leftTab === "twist" ? "seg-btn seg-btn-active" : "seg-btn"}
              onClick={() => setLeftTab("twist")}
            >
              Interview Twist
            </button>
          </div>

          {leftTab === "description" && (
            <>
              <p style={{ margin: 0, lineHeight: 1.6, fontSize: "0.92rem" }}>{problem.statement}</p>

              <strong style={{ fontSize: "0.86rem", marginTop: 4 }}>Examples</strong>
              {problem.examples.map((ex, idx) => (
                <div key={idx} className="example-card">
                  <div><strong>Input:</strong> <code>{ex.input}</code></div>
                  <div><strong>Output:</strong> <code>{ex.output}</code></div>
                  <div className="brand-sub">{ex.explanation}</div>
                </div>
              ))}

              <strong style={{ fontSize: "0.86rem", marginTop: 4 }}>Constraints</strong>
              <div className="btn-row">
                {problem.constraints.map((c) => (
                  <span key={c} className="badge"><code>{c}</code></span>
                ))}
              </div>
            </>
          )}

          {leftTab === "submissions" && (
            submissions.length === 0 ? (
              <p className="card-subtitle">No submissions yet. Write your code and click Submit.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {submissions.map((item, idx) => (
                  <div key={item.id ?? `sub-${idx}`} className="example-card">
                    <div className="tracker-top">
                      <strong style={{ color: item.verdict === "Accepted" ? "var(--green)" : "var(--red)" }}>
                        {item.verdict}
                      </strong>
                      <span className="badge">
                        {LANGUAGE_LABELS[item.language]} • {item.passed_count}/{item.total_count}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

          {leftTab === "twist" && (
            <InterviewTwistPanel slug={slug} language={language} uiLang={uiLang} />
          )}
        </div>

        <div className="ide-right">
          <div className="editor-bar">
            <span className="brand-sub">{draftStatus}</span>

            <div className="btn-row">
              <span className="brand-sub">AI Explanation:</span>
              <div className="segmented" aria-label="Explanation helper language">
                <button
                  type="button"
                  className={uiLang === "en" ? "seg-btn seg-btn-active" : "seg-btn"}
                  onClick={() => handleUiLangChange("en")}
                >
                  English
                </button>
                <button
                  type="button"
                  className={uiLang === "hinglish" ? "seg-btn seg-btn-active" : "seg-btn"}
                  onClick={() => handleUiLangChange("hinglish")}
                >
                  Simple Hinglish
                </button>
              </div>
            </div>
          </div>

          <div className="monaco-box">
            <Editor
              height="390px"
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
                padding: { top: 12 },
              }}
            />
          </div>

          <div className="console-box">
            <div className="btn-row">
              <span className="badge">
                Line {selection.startLine}
                {selection.endLine !== selection.startLine ? `–${selection.endLine}` : ""}
              </span>
              <input
                type="text"
                className="input"
                style={{ flex: 1, minWidth: 160, padding: "6px 12px" }}
                value={doubtQuestion}
                onChange={(e) => setDoubtQuestion(e.target.value)}
                placeholder="Ask a doubt about selected line..."
              />
              <button
                type="button"
                className="btn btn-dark btn-sm"
                disabled={askingDoubt}
                onClick={() => void handleAskDoubt()}
              >
                {askingDoubt ? "Checking..." : "Ask Doubt"}
              </button>
            </div>

            {doubtResult && (
              <div className="alert alert-info">
                <div className="tracker-top" style={{ marginBottom: 4 }}>
                  <div className="btn-row">
                    <strong>Line {doubtResult.start_line}–{doubtResult.end_line}</strong>
                    <span className="badge badge-blue">{doubtResult.topic_tag}</span>
                  </div>
                  {sheetRowId && (
                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      disabled={doubtSaved}
                      onClick={() => void handleSaveDoubtToNote()}
                    >
                      {doubtSaved ? "Saved to Note ✓" : "Save to Sheet Note"}
                    </button>
                  )}
                </div>
                <div>{doubtResult.explanation}</div>
                <div style={{ marginTop: 4 }}><strong>Tip:</strong> {doubtResult.tip}</div>
              </div>
            )}

            <div className="segmented" style={{ alignSelf: "flex-start" }}>
              <button
                type="button"
                className={consoleTab === "input" ? "seg-btn seg-btn-active" : "seg-btn"}
                onClick={() => setConsoleTab("input")}
              >
                Test Input
              </button>
              <button
                type="button"
                className={consoleTab === "result" ? "seg-btn seg-btn-active" : "seg-btn"}
                onClick={() => setConsoleTab("result")}
              >
                Result
              </button>
              {dryRunSteps.length > 0 && (
                <button
                  type="button"
                  className={consoleTab === "dryrun" ? "seg-btn seg-btn-active" : "seg-btn"}
                  onClick={() => setConsoleTab("dryrun")}
                >
                  Dry Run
                </button>
              )}
              {approachReview && (
                <button
                  type="button"
                  className={consoleTab === "review" ? "seg-btn seg-btn-active" : "seg-btn"}
                  onClick={() => setConsoleTab("review")}
                >
                  Approach Review
                </button>
              )}
            </div>

            {consoleTab === "input" && (
              <textarea
                className="textarea"
                rows={3}
                value={stdin}
                onChange={(e) => setStdin(e.target.value)}
              />
            )}

            {consoleTab === "result" && (
              <>
                {execError && <div className="alert alert-err">{execError}</div>}

                {!execError && !runResult && !submitResult && (
                  <p className="brand-sub">Click Run or Submit to test your code in the sandbox.</p>
                )}

                {runResult && (
                  <div>
                    <div className="btn-row">
                      <span className="badge">{runResult.status_description}</span>
                      <span className="badge">{runResult.judge0_language_name}</span>
                      {runResult.time && <span className="badge">{runResult.time}s</span>}
                    </div>
                    {runResult.compile_output && <pre className="code-pre code-pre-err">{runResult.compile_output}</pre>}
                    {runResult.stderr && <pre className="code-pre code-pre-err">{runResult.stderr}</pre>}
                    {runResult.stdout && <pre className="code-pre">{runResult.stdout}</pre>}
                  </div>
                )}

                {submitResult && (
                  <div className={`alert ${submitResult.verdict === "Accepted" ? "alert-ok" : "alert-err"}`}>
                    <div className="btn-row">
                      <strong>{submitResult.verdict}</strong>
                      <span className="badge">{submitResult.passed_count}/{submitResult.total_count} Passed</span>
                    </div>
                    {submitResult.failing_input && (
                      <div style={{ marginTop: 8, fontSize: "0.84rem" }}>
                        <div><strong>Input:</strong> <code>{submitResult.failing_input}</code></div>
                        <div><strong>Expected:</strong> <code>{submitResult.expected_output}</code></div>
                        <div><strong>Actual:</strong> <code>{submitResult.actual_output || "—"}</code></div>
                      </div>
                    )}
                    {submitResult.error_output && <pre className="code-pre code-pre-err">{submitResult.error_output}</pre>}
                  </div>
                )}
              </>
            )}

            {consoleTab === "dryrun" && activeStep && (
              <div className="example-card">
                <div className="tracker-top">
                  <strong>Step {dryRunIdx + 1} / {dryRunSteps.length}</strong>
                  <div className="btn-row">
                    <button type="button" className="btn btn-soft btn-sm" disabled={dryRunIdx === 0} onClick={() => setDryRunIdx((i) => Math.max(0, i - 1))}>Prev</button>
                    <button type="button" className="btn btn-soft btn-sm" disabled={dryRunIdx >= dryRunSteps.length - 1} onClick={() => setDryRunIdx((i) => Math.min(dryRunSteps.length - 1, i + 1))}>Next</button>
                    <button type="button" className="btn btn-soft btn-sm" onClick={() => setDryRunIdx(0)}>Reset</button>
                  </div>
                </div>
                <div className="btn-row" style={{ marginTop: 6 }}>
                  <span className="badge">left: {activeStep.left}</span>
                  <span className="badge">right: {activeStep.right}</span>
                  <span className="badge">sum: {activeStep.window_sum}</span>
                  <span className="badge">best: {activeStep.best_len}</span>
                </div>
                <div style={{ marginTop: 6 }}>{activeStep.explanation}</div>
              </div>
            )}

            {consoleTab === "review" && approachReview && (
              <div className="alert alert-ok">
                <div className="btn-row" style={{ marginBottom: 6 }}>
                  <strong>{approachReview.detected_approach}</strong>
                  <span className="badge">Time: {approachReview.time_complexity}</span>
                  <span className="badge">Space: {approachReview.space_complexity}</span>
                </div>
                <div>{approachReview.summary}</div>
                <div style={{ marginTop: 4 }}><strong>Trade-offs:</strong> {approachReview.tradeoffs}</div>
                <div style={{ marginTop: 4 }}><strong>Next:</strong> {approachReview.better_approach}</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
