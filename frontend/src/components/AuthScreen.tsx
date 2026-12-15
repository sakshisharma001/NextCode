import { FormEvent, useState } from "react";
import { Code2, FileSpreadsheet, ShieldCheck, Sparkles, Users, Zap } from "lucide-react";
import type { AuthTokenResponse, UserRole } from "../types/sheet";

interface AuthScreenProps {
  onAuthenticated: (payload: AuthTokenResponse) => void;
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [role, setRole] = useState<UserRole>("student");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/signup";
    const body =
      mode === "login"
        ? { email: email.trim(), password }
        : { name: name.trim(), email: email.trim(), password, role };

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = (await res.json()) as AuthTokenResponse & { detail?: string };
      if (!res.ok) {
        setError(payload.detail ?? `Authentication failed (HTTP ${res.status}).`);
        return;
      }
      onAuthenticated(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error during sign in.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (demoRole: UserRole) => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/demo-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: demoRole }),
      });
      const payload = (await res.json()) as AuthTokenResponse & { detail?: string };
      if (!res.ok) {
        setError(payload.detail ?? `Demo login failed (HTTP ${res.status}).`);
        return;
      }
      onAuthenticated(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error during demo login.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-hero-grid">
      <section className="auth-showcase">
        <div className="btn-row">
          <span className="badge badge-amber">
            <Sparkles size={13} /> Placement-Ready DSA Lab
          </span>
          <span className="badge badge-green">
            <ShieldCheck size={13} /> C++ · Java · Python · JS Live
          </span>
        </div>

        <h2 className="hero-headline">
          Stop memorizing solutions. <span className="hero-accent">Master the pattern.</span>
        </h2>

        <p className="card-subtitle" style={{ margin: 0, fontSize: "0.92rem", lineHeight: 1.55 }}>
          Bring your existing Striver, NeetCode, or college Excel sheet into one LeetCode-style
          workspace with live sandbox execution, visual dry runs, and Interview Twists.
        </p>

        <div className="feature-list">
          <div className="feature-row">
            <div className="feature-icon" style={{ background: "var(--lc-amber-soft)", color: "var(--lc-amber)" }}>
              <FileSpreadsheet size={18} />
            </div>
            <div>
              <strong style={{ fontSize: "0.9rem" }}>Sheet-First Workflow</strong>
              <p className="card-subtitle">Upload .xlsx/.csv, map columns once, and preserve exact topic order.</p>
            </div>
          </div>

          <div className="feature-row">
            <div className="feature-icon" style={{ background: "var(--lc-green-soft)", color: "var(--lc-green)" }}>
              <Code2 size={18} />
            </div>
            <div>
              <strong style={{ fontSize: "0.9rem" }}>4-Language Sandbox + Visual Dry Run</strong>
              <p className="card-subtitle">Run &amp; submit in C++, Java, Python, or JS with line doubts and animated traces.</p>
            </div>
          </div>

          <div className="feature-row">
            <div className="feature-icon" style={{ background: "var(--lc-violet-soft)", color: "var(--lc-violet)" }}>
              <Zap size={18} />
            </div>
            <div>
              <strong style={{ fontSize: "0.9rem" }}>Interview Twist &amp; Break My Code</strong>
              <p className="card-subtitle">Test untagged stories and prove with counterexamples when constraints change.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="lc-card">
        <div style={{ marginBottom: 16 }}>
          <h3 className="card-title">{mode === "login" ? "Sign in to NextCode" : "Create Account"}</h3>
          <p className="card-subtitle">Your drafts, sheet progress, and twist mastery sync securely.</p>
        </div>

        <div className="segmented" style={{ display: "flex", marginBottom: 16 }}>
          <button
            type="button"
            className={mode === "login" ? "seg-btn seg-btn-active" : "seg-btn"}
            style={{ flex: 1 }}
            onClick={() => {
              setMode("login");
              setError(null);
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={mode === "signup" ? "seg-btn seg-btn-active" : "seg-btn"}
            style={{ flex: 1 }}
            onClick={() => {
              setMode("signup");
              setError(null);
            }}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {mode === "signup" && (
            <>
              <label className="field">
                <span>Full Name</span>
                <input
                  className="input"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Sakshi Sharma"
                  required
                  minLength={2}
                />
              </label>

              <label className="field">
                <span>Role</span>
                <select className="select" value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
                  <option value="student">Student</option>
                  <option value="teacher">Teacher</option>
                </select>
              </label>
            </>
          )}

          <label className="field">
            <span>Email</span>
            <input
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@college.edu"
              required
            />
          </label>

          <label className="field">
            <span>Password</span>
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              required
              minLength={mode === "signup" ? 6 : 1}
            />
          </label>

          {error && (
            <div className="alert alert-err" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-amber" disabled={submitting} style={{ marginTop: 4 }}>
            {submitting ? "Authenticating..." : mode === "login" ? "Sign In" : "Create Account"}
          </button>
        </form>

        <div style={{ marginTop: 18, paddingTop: 14, borderTop: "1px solid var(--border)" }}>
          <p className="card-subtitle" style={{ textAlign: "center", marginBottom: 10 }}>
            Instant Demo Access (Real JWT Session)
          </p>
          <div className="btn-row" style={{ justifyContent: "center" }}>
            <button
              type="button"
              className="btn btn-green btn-sm"
              disabled={submitting}
              onClick={() => void handleDemoLogin("student")}
            >
              <Code2 size={14} /> Demo Student
            </button>
            <button
              type="button"
              className="btn btn-indigo btn-sm"
              disabled={submitting}
              onClick={() => void handleDemoLogin("teacher")}
            >
              <Users size={14} /> Demo Teacher
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
