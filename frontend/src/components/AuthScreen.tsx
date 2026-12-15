import { FormEvent, useState } from "react";
import { Eye, EyeOff, GraduationCap, User as UserIcon } from "lucide-react";
import type { AuthTokenResponse, UserRole } from "../types/sheet";

interface AuthScreenProps {
  onAuthenticated: (payload: AuthTokenResponse) => void;
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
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
    <div className="auth-centered-wrap">
      <section className="lc-card auth-card">
        <div className="auth-header">
          <div className="brand-mark auth-logo-mark">NC</div>
          <h2 className="auth-title">
            {mode === "login" ? "Sign in to NextCode" : "Create your account"}
          </h2>
          <p className="card-subtitle" style={{ margin: 0 }}>
            Practice your own DSA sheet with live judging &amp; weekly revision tests
          </p>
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
            Sign Up
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} style={{ display: "flex", flexDirection: "column", gap: 13 }}>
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

              <div className="field">
                <span>Account Type</span>
                <div className="segmented" style={{ display: "flex" }}>
                  <button
                    type="button"
                    className={role === "student" ? "seg-btn seg-btn-active" : "seg-btn"}
                    style={{ flex: 1, display: "inline-flex", justifyContent: "center", gap: 6, alignItems: "center" }}
                    onClick={() => setRole("student")}
                  >
                    <UserIcon size={14} /> Student
                  </button>
                  <button
                    type="button"
                    className={role === "teacher" ? "seg-btn seg-btn-active" : "seg-btn"}
                    style={{ flex: 1, display: "inline-flex", justifyContent: "center", gap: 6, alignItems: "center" }}
                    onClick={() => setRole("teacher")}
                  >
                    <GraduationCap size={14} /> Teacher
                  </button>
                </div>
              </div>
            </>
          )}

          <label className="field">
            <span>Email</span>
            <input
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@college.edu"
              autoComplete="email"
              required
            />
          </label>

          <label className="field">
            <span>Password</span>
            <div className="password-wrap">
              <input
                className="input"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                required
                minLength={6}
                style={{ paddingRight: 38 }}
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </label>

          {error && <div className="alert alert-err">{error}</div>}

          <button type="submit" className="btn btn-amber" style={{ width: "100%", marginTop: 2 }} disabled={submitting}>
            {submitting ? "Please wait..." : mode === "login" ? "Sign In" : "Create Account"}
          </button>
        </form>

        <div className="auth-divider">
          <span>or quick demo</span>
        </div>

        <div className="btn-row" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <button
            type="button"
            className="btn btn-soft btn-sm"
            disabled={submitting}
            onClick={() => void handleDemoLogin("student")}
          >
            <UserIcon size={14} /> Student Demo
          </button>
          <button
            type="button"
            className="btn btn-soft btn-sm"
            disabled={submitting}
            onClick={() => void handleDemoLogin("teacher")}
          >
            <GraduationCap size={14} /> Teacher Demo
          </button>
        </div>
      </section>
    </div>
  );
}
