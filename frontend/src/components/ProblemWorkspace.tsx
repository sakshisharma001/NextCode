import { useEffect, useRef, useState } from "react";
import Editor, { type OnMount } from "@monaco-editor/react";
import {
  ArrowLeft,
  Clock,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Zap,
} from "lucide-react";
import { apiFetch } from "../lib/api";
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
  theme?: "dark" | "light";
  onSheetSynced?: () => void;
  onBack: () => void;
}

const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
  python: "Python 3",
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

const DRY_RUN_ARRAYS: Record<string, string[]> = {
  "minimum-size-subarray-sum": ["2", "3", "1", "2", "4", "3"],
  "two-sum": ["3", "2", "4"],
  "best-time-to-buy-and-sell-stock": ["7", "1", "5", "3", "6", "4"],
  "binary-search": ["-1", "0", "3", "5", "9", "12"],
  "valid-parentheses": ["(", "]"],
  "climbing-stairs": ["1", "2", "3"],
};

function extractDryRunCells(failingInput: string | undefined, slug: string): string[] {
  if (failingInput) {
    const lines = failingInput
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      const tokens = lines[i].split(/\s+/);
      if (tokens.length > 1 && tokens.every((t) => /^-?\d+$/.test(t))) {
        return tokens.slice(0, 12);
      }
    }
    if (lines.length === 1 && lines[0].length > 1 && lines[0].length <= 12 && !/\d/.test(lines[0])) {
      return lines[0].split("");
    }
  }
  return DRY_RUN_ARRAYS[slug] ?? ["2", "3", "1", "2", "4", "3"];
}

export function ProblemWorkspace({
  slug,
  sheetRowId = null,
  initialTab = "description",
  theme = "dark",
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
  const [dryRunPlaying, setDryRunPlaying] = useState<boolean>(false);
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
    setDryRunPlaying(false);
  }, [slug]);

  useEffect(() => {
    if (!dryRunPlaying || dryRunSteps.length === 0) return;
    if (dryRunIdx >= dryRunSteps.length - 1) {
      setDryRunPlaying(false);
      return;
    }
    const id = window.setInterval(() => {
      setDryRunIdx((idx) => {
        if (idx >= dryRunSteps.length - 1) {
          setDryRunPlaying(false);
          return idx;
        }
        return idx + 1;
      });
    }, 900);
    return () => window.clearInterval(id);
  }, [dryRunPlaying, dryRunIdx, dryRunSteps.length]);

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
          apiFetch(`/api/problems/${slug}`),
          apiFetch("/api/execute/languages"),
          apiFetch(`/api/execute/submissions/${slug}`),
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

        if (langRes.ok && active) setRunnerStatus((await langRes.json()) as LanguagesStatusResponse);
        if (subRes.ok && active) setSubmissions((await subRes.json()) as SubmissionResult[]);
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
      const res = await apiFetch(`/api/problems/${slug}/dry-run`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ failing_input: failingInput, ui_lang: targetUiLang }),
      });
      if (res.ok) {
        const data = (await res.json()) as { steps: DryRunStep[] };
        setDryRunSteps(data.steps);
        setDryRunIdx(0);
        setDryRunPlaying(false);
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
      const res = await apiFetch(`/api/problems/${slug}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language: targetLang, source_code: code, ui_lang: targetUiLang }),
      });
      if (res.ok) setApproachReview((await res.json()) as ApproachReviewResult);
    } catch {
      // Optional.
    }
  };

  const handleUiLangChange = (nextLang: UiLanguage) => {
    setUiLang(nextLang);
    if (submitResult?.verdict === "Wrong Answer") void fetchDryRun(submitResult.failing_input, nextLang);
    if (submitResult?.verdict === "Accepted") void fetchApproachReview(language, drafts[language], nextLang);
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
      const res = await apiFetch(`/api/problems/${slug}/doubt`, {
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
    const res = await apiFetch(`/api/sheets/rows/${sheetRowId}`, {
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
      const res = await apiFetch(`/api/problems/${slug}/drafts/${lang}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      setDraftStatus(res.ok ? "Saved ✓" : "Local only");
    } catch {
      setDraftStatus("Save failed");
    }
  };

  const handleCodeChange = (value: string | undefined) => {
    const nextCode = value ?? "";
    setDrafts((prev) => ({ ...prev, [language]: nextCode }));
    setDraftStatus("Editing...");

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
      const res = await apiFetch("/api/execute/run", {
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
      const res = await apiFetch("/api/execute/submit", {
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
      <div className="lc-card centered-card">
        <p className="card-subtitle">Loading problem workspace...</p>
      </div>
    );
  }

  if (loadError || !problem) {
    return (
      <div className="lc-card centered-card">
        <div className="alert alert-err">{loadError ?? "Problem not found."}</div>
        <button type="button" className="btn btn-soft btn-sm" style={{ marginTop: 12 }} onClick={onBack}>
          ← Back to Problems
        </button>
      </div>
    );
  }

  const currentLangInfo = runnerStatus?.languages.find((l) => l.language === language);
  const busy = running || submitting;
  const activeStep = dryRunSteps[dryRunIdx];
  const dryRunCells = extractDryRunCells(submitResult?.failing_input, slug);
  const mins = String(Math.floor(elapsedSeconds / 60)).padStart(2, "0");
  const secs = String(elapsedSeconds % 60).padStart(2, "0");

  return (
    <div>
      <div className="ide-topbar">
        <div className="btn-row">
          <button type="button" className="btn btn-soft btn-sm" onClick={onBack}>
            <ArrowLeft size={14} /> Problem List
          </button>
          <span style={{ fontWeight: 700 }}>{problem.title}</span>
          <span className={problem.difficulty === "Easy" ? "diff-easy" : "diff-medium"}>
            {problem.difficulty}
          </span>
        </div>

        <div className="btn-row">
          <button type="button" className="btn btn-soft btn-sm" disabled={busy} onClick={() => void handleRun()}>
            <Play size={13} /> {running ? "Running..." : "Run"}
          </button>
          <button type="button" className="btn btn-green btn-sm" disabled={busy} onClick={() => void handleSubmit()}>
            <Send size={13} /> {submitting ? "Judging..." : "Submit"}
          </button>
        </div>

        <div className="btn-row">
          <span className="badge" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            <Clock size={12} /> {mins}:{secs}
          </span>
          {doubtsCount > 0 && <span className="badge badge-blue">Doubts: {doubtsCount}</span>}
          <span className="status-pill" title={runnerStatus?.detail ?? undefined}>
            <span className={runnerStatus?.runner_reachable ? "dot dot-green" : "dot dot-amber"} />
            {runnerStatus?.runner_reachable
              ? `Judge0 #${currentLangInfo?.judge0_id ?? ""}`
              : "Sandbox Offline"}
          </span>
        </div>
      </div>

      <div className="ide-grid">
        <section className="ide-pane">
          <div className="pane-tabs">
            <div className="segmented">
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
                style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
              >
                <Zap size={13} /> Interview Twist
              </button>
            </div>
            <span className="badge">{problem.topic}</span>
          </div>

          <div className="pane-body">
            {leftTab === "description" && (
              <>
                <h2 style={{ margin: 0, fontSize: "1.22rem" }}>{problem.title}</h2>
                <p style={{ margin: 0, lineHeight: 1.65, fontSize: "0.9rem" }}>{problem.statement}</p>

                {problem.examples.map((ex, idx) => (
                  <div key={idx}>
                    <div style={{ fontSize: "0.82rem", fontWeight: 700, marginBottom: 6 }}>
                      Example {idx + 1}:
                    </div>
                    <div className="example-block">
                      <div><strong>Input:</strong> {ex.input}</div>
                      <div><strong>Output:</strong> {ex.output}</div>
                      <div style={{ color: "var(--text-muted)" }}>Explanation: {ex.explanation}</div>
                    </div>
                  </div>
                ))}

                <div>
                  <div style={{ fontSize: "0.82rem", fontWeight: 700, marginBottom: 6 }}>Constraints:</div>
                  <div className="btn-row">
                    {problem.constraints.map((c) => (
                      <span key={c} className="badge"><code>{c}</code></span>
                    ))}
                  </div>
                </div>
              </>
            )}

            {leftTab === "submissions" && (
              submissions.length === 0 ? (
                <p className="card-subtitle">No submissions yet. Click Submit to grade your solution.</p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {submissions.map((item, idx) => (
                    <div key={item.id ?? `sub-${idx}`} className="stat-row">
                      <strong style={{ color: item.verdict === "Accepted" ? "var(--lc-green)" : "var(--lc-red)" }}>
                        {item.verdict}
                      </strong>
                      <span style={{ color: "var(--text-muted)" }}>
                        {LANGUAGE_LABELS[item.language]} • {item.passed_count}/{item.total_count}
                      </span>
                    </div>
                  ))}
                </div>
              )
            )}

            {leftTab === "twist" && (
              <InterviewTwistPanel slug={slug} language={language} uiLang={uiLang} />
            )}
          </div>
        </section>

        <div className="ide-right-col">
          <section className="ide-pane">
            <div className="pane-tabs">
              <div className="btn-row">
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
                <span className="card-subtitle" style={{ margin: 0 }}>{draftStatus}</span>
              </div>

              <div className="btn-row">
                <div className="segmented" aria-label="Explanation language">
                  <button
                    type="button"
                    className={uiLang === "en" ? "seg-btn seg-btn-active" : "seg-btn"}
                    onClick={() => handleUiLangChange("en")}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    className={uiLang === "hinglish" ? "seg-btn seg-btn-active" : "seg-btn"}
                    onClick={() => handleUiLangChange("hinglish")}
                  >
                    Hinglish
                  </button>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={handleResetStarter} disabled={busy}>
                  Reset
                </button>
              </div>
            </div>

            <Editor
              height="390px"
              language={MONACO_LANGUAGE_MAP[language]}
              value={drafts[language]}
              onChange={handleCodeChange}
              onMount={handleEditorMount}
              theme={theme === "dark" ? "vs-dark" : "vs-light"}
              options={{
                minimap: { enabled: false },
                fontSize: 14,
                scrollBeyondLastLine: false,
                automaticLayout: true,
                padding: { top: 12 },
              }}
            />

            <div className="pane-tabs" style={{ borderTop: "1px solid var(--border)", borderBottom: "none" }}>
              <span className="badge">
                Line {selection.startLine}
                {selection.endLine !== selection.startLine ? `–${selection.endLine}` : ""}
              </span>
              <input
                type="text"
                className="input"
                style={{ flex: 1, minWidth: 150, padding: "5px 10px" }}
                value={doubtQuestion}
                onChange={(e) => setDoubtQuestion(e.target.value)}
                placeholder="Ask a doubt about selected line..."
              />
              <button
                type="button"
                className="btn btn-amber btn-sm"
                disabled={askingDoubt}
                onClick={() => void handleAskDoubt()}
              >
                <HelpCircle size={13} /> {askingDoubt ? "..." : "Ask Doubt"}
              </button>
            </div>
          </section>

          <section className="ide-pane">
            <div className="pane-tabs">
              <div className="segmented">
                <button
                  type="button"
                  className={consoleTab === "input" ? "seg-btn seg-btn-active" : "seg-btn"}
                  onClick={() => setConsoleTab("input")}
                >
                  Testcase
                </button>
                <button
                  type="button"
                  className={consoleTab === "result" ? "seg-btn seg-btn-active" : "seg-btn"}
                  onClick={() => setConsoleTab("result")}
                >
                  Test Result
                </button>
                {dryRunSteps.length > 0 && (
                  <button
                    type="button"
                    className={consoleTab === "dryrun" ? "seg-btn seg-btn-active" : "seg-btn"}
                    onClick={() => setConsoleTab("dryrun")}
                    style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
                  >
                    <Sparkles size={13} /> Visual Dry Run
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
            </div>

            <div className="console-body">
              {doubtResult && (
                <div className="alert alert-info">
                  <div className="toolbar" style={{ marginBottom: 4 }}>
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
                        {doubtSaved ? "Saved ✓" : "Save to Sheet Note"}
                      </button>
                    )}
                  </div>
                  {selection.selectedCode.trim() && (
                    <pre className="code-pre" style={{ marginBottom: 6 }}>
                      {selection.selectedCode.trim()}
                    </pre>
                  )}
                  <div>{doubtResult.explanation}</div>
                  <div style={{ marginTop: 4 }}><strong>Tip:</strong> {doubtResult.tip}</div>
                </div>
              )}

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
                    <p className="card-subtitle">Run or Submit your code to see test output here.</p>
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
                        <strong style={{ fontSize: "0.96rem" }}>{submitResult.verdict}</strong>
                        <span className="badge">{submitResult.passed_count}/{submitResult.total_count} Passed</span>
                      </div>
                      {submitResult.failing_input && (
                        <div style={{ marginTop: 8, fontSize: "0.82rem" }}>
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
                <div className="twist-box">
                  <div className="toolbar">
                    <strong>Step {dryRunIdx + 1} / {dryRunSteps.length}</strong>
                    <div className="btn-row">
                      <button
                        type="button"
                        className={dryRunPlaying ? "btn btn-amber btn-sm" : "btn btn-green btn-sm"}
                        onClick={() => {
                          if (!dryRunPlaying && dryRunIdx >= dryRunSteps.length - 1) setDryRunIdx(0);
                          setDryRunPlaying((p) => !p);
                        }}
                      >
                        {dryRunPlaying ? <Pause size={13} /> : <Play size={13} />}
                        {dryRunPlaying ? "Pause" : "Auto-Play"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-soft btn-sm"
                        disabled={dryRunIdx === 0}
                        onClick={() => {
                          setDryRunPlaying(false);
                          setDryRunIdx((i) => Math.max(0, i - 1));
                        }}
                      >
                        Prev
                      </button>
                      <button
                        type="button"
                        className="btn btn-soft btn-sm"
                        disabled={dryRunIdx >= dryRunSteps.length - 1}
                        onClick={() => {
                          setDryRunPlaying(false);
                          setDryRunIdx((i) => Math.min(dryRunSteps.length - 1, i + 1));
                        }}
                      >
                        Next
                      </button>
                      <button
                        type="button"
                        className="btn btn-soft btn-sm"
                        onClick={() => {
                          setDryRunPlaying(false);
                          setDryRunIdx(0);
                        }}
                      >
                        <RotateCcw size={13} /> Reset
                      </button>
                    </div>
                  </div>

                  <div className="array-strip">
                    {dryRunCells.map((cell, idx) => {
                      const inWindow =
                        idx >= Math.min(activeStep.left, activeStep.right) &&
                        idx <= Math.max(activeStep.left, activeStep.right);
                      const isL = idx === activeStep.left;
                      const isR = idx === activeStep.right;
                      return (
                        <div key={`${idx}-${cell}`} className="array-cell-wrap">
                          <div className={inWindow ? "array-cell array-cell-active" : "array-cell"}>
                            {cell}
                          </div>
                          <div className="pointer-tags">
                            {isL && <span className="ptr-tag ptr-l">L</span>}
                            {isR && <span className="ptr-tag ptr-r">R</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="btn-row" style={{ marginBottom: 6 }}>
                    <span className="badge">left: {activeStep.left}</span>
                    <span className="badge">right: {activeStep.right}</span>
                    <span className="badge">val/sum: {activeStep.window_sum}</span>
                    <span className="badge">state: {activeStep.best_len}</span>
                  </div>
                  <div style={{ fontSize: "0.86rem" }}>{activeStep.explanation}</div>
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
          </section>
        </div>
      </div>
    </div>
  );
}
