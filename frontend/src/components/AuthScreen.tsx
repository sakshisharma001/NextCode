import { FormEvent, useState } from "react";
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
    <section className="lc-card centered-card" style={{ maxWidth: 460, marginTop: 32 }}>
      <div style={{ textAlign: "center", marginBottom: 18 }}>
        <div className="brand-mark" style={{ margin: "0 auto 10px", width: 42, height: 42, fontSize: "1.05rem" }}>
          NC
        </div>
        <h2 className="card-title">Welcome to NextCode</h2>
        <p className="card-subtitle">Sign in to track sheets, save code drafts, and unlock twists.</p>
      </div>

      <div className="segmented" style={{ display: "flex", marginBottom: 18 }}>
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
              <span>Account Role</span>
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
          {submitting ? "Please wait..." : mode === "login" ? "Sign In" : "Create Account"}
        </button>
      </form>

      <div style={{ marginTop: 20, paddingTop: 16, borderTop: "1px solid var(--border)" }}>
        <p className="card-subtitle" style={{ textAlign: "center", marginBottom: 10 }}>
          Quick 1-Click Demo Access
        </p>
        <div className="btn-row" style={{ justifyContent: "center" }}>
          <button
            type="button"
            className="btn btn-green btn-sm"
            disabled={submitting}
            onClick={() => void handleDemoLogin("student")}
          >
            Demo Student
          </button>
          <button
            type="button"
            className="btn btn-indigo btn-sm"
            disabled={submitting}
            onClick={() => void handleDemoLogin("teacher")}
          >
            Demo Teacher
          </button>
        </div>
      </div>
    </section>
  );
}
