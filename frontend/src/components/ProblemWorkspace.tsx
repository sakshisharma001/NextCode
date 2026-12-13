import { useEffect, useRef, useState } from "react";
import Editor from "@monaco-editor/react";
import type {
  ExecutionRunResult,
  LanguagesStatusResponse,
  ProblemDetail,
  SupportedLanguage,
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
  const [runResult, setRunResult] = useState<ExecutionRunResult | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    const loadWorkspace = async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const [probRes, langRes] = await Promise.all([
          fetch(`/api/problems/${slug}`),
          fetch("/api/execute/languages"),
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
    setRunError(null);
    setRunResult(null);
    try {
      const res = await fetch("/api/execute/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language,
          source_code: drafts[language],
          stdin,
        }),
      });
      const payload = (await res.json()) as ExecutionRunResult & { detail?: string };
      if (!res.ok) {
        setRunError(payload.detail ?? `Execution failed (HTTP ${res.status})`);
        return;
      }
      setRunResult(payload);
    } catch (err) {
      setRunError(err instanceof Error ? err.message : "Network error while calling /execute/run.");
    } finally {
      setRunning(false);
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
              <span>Run Input (stdin)</span>
              <textarea
                rows={4}
                value={stdin}
                onChange={(e) => setStdin(e.target.value)}
              />
            </label>
          </div>
        </div>

        <div className="editor-pane">
          <div className="editor-toolbar">
            <span className="muted">{draftStatus}</span>
            <div className="button-row">
              <button type="button" className="btn-secondary" onClick={handleResetStarter}>
                Reset Starter
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={running}
                onClick={() => void handleRun()}
              >
                {running ? "Running..." : "Run Code"}
              </button>
            </div>
          </div>

          <div className="monaco-wrap">
            <Editor
              height="380px"
              language={MONACO_LANGUAGE_MAP[language]}
              value={drafts[language]}
              onChange={handleCodeChange}
              theme="vs-light"
              options={{
                minimap: { enabled: false },
                fontSize: 14,
                scrollBeyondLastLine: false,
                automaticLayout: true,
              }}
            />
          </div>

          {runError && (
            <div className="alert-error" role="alert">
              <strong>Run Error:</strong> {runError}
            </div>
          )}

          {runResult && (
            <div className="output-panel">
              <div className="meta-strip">
                <span className="pill"><strong>Status:</strong> {runResult.status_description}</span>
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
        </div>
      </div>
    </section>
  );
}
