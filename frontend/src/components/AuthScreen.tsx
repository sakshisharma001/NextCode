import { FormEvent, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Smartphone,
  User as UserIcon,
} from "lucide-react";
import type { AuthTokenResponse, OtpResponse, UserRole } from "../types/sheet";

interface AuthScreenProps {
  onAuthenticated: (payload: AuthTokenResponse) => void;
}

const SAVED_ACCOUNTS_KEY = "nextcode_saved_accounts";

interface SavedAccountSummary {
  email: string;
  name: string;
  role: UserRole;
  avatar_url?: string;
  token: string;
}

function readSavedAccounts(): SavedAccountSummary[] {
  try {
    const raw = localStorage.getItem(SAVED_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedAccountSummary[];
    return Array.isArray(parsed) ? parsed.slice(0, 3) : [];
  } catch {
    return [];
  }
}

export function rememberAccount(payload: AuthTokenResponse): void {
  const existing = readSavedAccounts().filter((a) => a.email !== payload.user.email);
  const next: SavedAccountSummary[] = [
    {
      email: payload.user.email,
      name: payload.user.name,
      role: payload.user.role,
      avatar_url: payload.user.avatar_url,
      token: payload.access_token,
    },
    ...existing,
  ].slice(0, 3);
  localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(next));
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [loginMethod, setLoginMethod] = useState<"password" | "otp">("password");
  const [rememberMe, setRememberMe] = useState<boolean>(true);
  const [savedAccounts] = useState<SavedAccountSummary[]>(() => readSavedAccounts());

  const [name, setName] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [phone, setPhone] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [role, setRole] = useState<UserRole>("student");

  const [otpTarget, setOtpTarget] = useState<string>("");
  const [otpCode, setOtpCode] = useState<string>("");
  const [otpSentInfo, setOtpSentInfo] = useState<OtpResponse | null>(null);
  const [sendingOtp, setSendingOtp] = useState<boolean>(false);

  const [showGoogleModal, setShowGoogleModal] = useState<boolean>(false);
  const [googleName, setGoogleName] = useState<string>("");
  const [googleEmail, setGoogleEmail] = useState<string>("");

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const completeAuth = (payload: AuthTokenResponse) => {
    if (rememberMe) {
      rememberAccount(payload);
    }
    onAuthenticated(payload);
  };

  const handleRequestOtp = async (channel: "signup" | "login", rawTarget: string) => {
    const clean = rawTarget.trim();
    if (!clean) {
      setError("Please enter your mobile number or email first.");
      return;
    }
    setSendingOtp(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: clean, channel }),
      });
      const payload = (await res.json()) as OtpResponse & { detail?: string };
      if (!res.ok) {
        setError(payload.detail ?? `Could not send OTP (HTTP ${res.status}).`);
        return;
      }
      setOtpSentInfo(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error sending OTP.");
    } finally {
      setSendingOtp(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      if (mode === "login" && loginMethod === "otp") {
        const res = await fetch("/api/auth/login-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ target: otpTarget.trim(), otp_code: otpCode.trim() }),
        });
        const payload = (await res.json()) as AuthTokenResponse & { detail?: string };
        if (!res.ok) {
          setError(payload.detail ?? `OTP sign-in failed (HTTP ${res.status}).`);
          return;
        }
        completeAuth(payload);
        return;
      }

      if (mode === "signup" && !otpCode.trim()) {
        setError("Please click 'Send OTP' and enter the 6-digit verification code.");
        setSubmitting(false);
        return;
      }

      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/signup";
      const body =
        mode === "login"
          ? { email: email.trim(), password }
          : {
              name: name.trim(),
              email: email.trim(),
              phone: phone.trim(),
              password,
              role,
              otp_code: otpCode.trim(),
            };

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
      completeAuth(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error during sign in.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSavedQuickLogin = async (acct: SavedAccountSummary) => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/me", {
        headers: { Authorization: `Bearer ${acct.token}` },
      });
      if (!res.ok) {
        setError("Saved session expired. Please sign in with your password or Google.");
        setEmail(acct.email);
        return;
      }
      const user = (await res.json()) as AuthTokenResponse["user"];
      onAuthenticated({ access_token: acct.token, token_type: "bearer", user });
    } catch {
      setEmail(acct.email);
      setError("Could not resume saved session. Please sign in.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: googleName.trim() || googleEmail.split("@")[0] || "Google User",
          email: googleEmail.trim(),
          role: "student",
        }),
      });
      const payload = (await res.json()) as AuthTokenResponse & { detail?: string };
      if (!res.ok) {
        setError(payload.detail ?? `Google sign-in failed (HTTP ${res.status}).`);
        return;
      }
      setShowGoogleModal(false);
      completeAuth(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error during Google sign in.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-centered-wrap">
      <section className="lc-card auth-card">
        <div className="auth-header">
          <img src="/nextcode-logo.jpg" alt="NextCode Logo" className="auth-logo-img" />
          <h2 className="auth-title">
            {mode === "login" ? "Sign in to NextCode" : "Create your NextCode account"}
          </h2>
          <p className="card-subtitle" style={{ margin: 0 }}>
            Sheet-powered DSA, live 4-language judging, weekly tests &amp; 1v1 battles
          </p>
        </div>

        {mode === "login" && savedAccounts.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: "0.76rem", color: "var(--text-muted)", marginBottom: 6, fontWeight: 600 }}>
              Saved Quick Sign-In
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {savedAccounts.map((acct) => (
                <button
                  key={acct.email}
                  type="button"
                  className="saved-account-pill"
                  disabled={submitting}
                  onClick={() => void handleSavedQuickLogin(acct)}
                >
                  <div className="saved-avatar">
                    {acct.avatar_url ? (
                      <img src={acct.avatar_url} alt={acct.name} className="avatar-img-cover" />
                    ) : (
                      acct.name.slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div style={{ textAlign: "left", flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: "0.85rem" }}>{acct.name}</div>
                    <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{acct.email}</div>
                  </div>
                  <span className="badge badge-green">Continue →</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="segmented" style={{ display: "flex", marginBottom: 14 }}>
          <button
            type="button"
            className={mode === "login" ? "seg-btn seg-btn-active" : "seg-btn"}
            style={{ flex: 1 }}
            onClick={() => {
              setMode("login");
              setError(null);
              setOtpSentInfo(null);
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
              setOtpSentInfo(null);
            }}
          >
            Create Account
          </button>
        </div>

        {mode === "login" && (
          <div className="btn-row" style={{ marginBottom: 12 }}>
            <button
              type="button"
              className={loginMethod === "password" ? "topic-chip topic-chip-active" : "topic-chip"}
              onClick={() => {
                setLoginMethod("password");
                setError(null);
              }}
            >
              <KeyRound size={12} /> Password
            </button>
            <button
              type="button"
              className={loginMethod === "otp" ? "topic-chip topic-chip-active" : "topic-chip"}
              onClick={() => {
                setLoginMethod("otp");
                setError(null);
              }}
            >
              <Smartphone size={12} /> Mobile / Email OTP
            </button>
          </div>
        )}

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
                <span>Mobile Number</span>
                <div className="btn-row" style={{ flexWrap: "nowrap" }}>
                  <input
                    className="input"
                    type="tel"
                    style={{ flex: 1 }}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    required
                  />
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    disabled={sendingOtp}
                    onClick={() => void handleRequestOtp("signup", phone || email)}
                  >
                    {sendingOtp ? "..." : otpSentInfo ? "Resend OTP" : "Send OTP"}
                  </button>
                </div>
              </label>

              <label className="field">
                <span>6-Digit OTP</span>
                <input
                  className="input"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="Enter 6-digit OTP"
                  required
                />
              </label>

              <div className="field">
                <span>Role</span>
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

              <label className="field">
                <span>Password</span>
                <div className="password-wrap">
                  <input
                    className="input"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create password (min 6 chars)"
                    autoComplete="new-password"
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
            </>
          )}

          {mode === "login" && loginMethod === "password" && (
            <>
              <label className="field">
                <span>Email</span>
                <input
                  className="input"
                  type="email"
                  name="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@college.edu"
                  autoComplete="username"
                  required
                />
              </label>

              <label className="field">
                <span>Password</span>
                <div className="password-wrap">
                  <input
                    className="input"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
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

              <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: "0.82rem", color: "var(--text-muted)", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                Save this account for direct 1-click sign-in next time
              </label>
            </>
          )}

          {mode === "login" && loginMethod === "otp" && (
            <>
              <label className="field">
                <span>Mobile Number or Email</span>
                <div className="btn-row" style={{ flexWrap: "nowrap" }}>
                  <input
                    className="input"
                    type="text"
                    style={{ flex: 1 }}
                    value={otpTarget}
                    onChange={(e) => setOtpTarget(e.target.value)}
                    placeholder="9876543210 or name@college.edu"
                    required
                  />
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    disabled={sendingOtp}
                    onClick={() => void handleRequestOtp("login", otpTarget)}
                  >
                    {sendingOtp ? "..." : otpSentInfo ? "Resend" : "Send OTP"}
                  </button>
                </div>
              </label>

              <label className="field">
                <span>6-Digit OTP</span>
                <input
                  className="input"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="Enter 6-digit OTP"
                  required
                />
              </label>
            </>
          )}

          {otpSentInfo && (
            <div className="alert alert-info">
              <div className="btn-row" style={{ marginBottom: 2 }}>
                <CheckCircle2 size={14} />
                <strong>{otpSentInfo.message}</strong>
              </div>
              {otpSentInfo.dev_otp_preview && (
                <div style={{ fontSize: "0.8rem" }}>
                  Local Sandbox OTP Preview: <code>{otpSentInfo.dev_otp_preview}</code>
                </div>
              )}
            </div>
          )}

          {error && <div className="alert alert-err">{error}</div>}

          <button type="submit" className="btn btn-amber" style={{ width: "100%", marginTop: 2 }} disabled={submitting}>
            {submitting
              ? "Please wait..."
              : mode === "login"
                ? loginMethod === "otp"
                  ? "Verify OTP & Sign In"
                  : "Sign In"
                : "Verify OTP & Create Account"}
          </button>
        </form>

        <div className="auth-divider">
          <span>or</span>
        </div>

        <button
          type="button"
          className="btn btn-soft google-btn"
          disabled={submitting}
          onClick={() => {
            setError(null);
            setShowGoogleModal(true);
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12S6.7 21.6 12 21.6c6.9 0 9.1-4.8 9.1-7.3 0-.5-.1-.9-.1-1.3H12z"
            />
          </svg>
          Continue with Google
        </button>
      </section>

      {showGoogleModal && (
        <div className="modal-backdrop" onClick={() => setShowGoogleModal(false)} role="dialog" aria-modal="true">
          <div className="modal-card" style={{ maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
            <div className="toolbar">
              <h3 className="card-title" style={{ margin: 0 }}>Continue with Google</h3>
              <button type="button" className="btn btn-soft btn-sm" onClick={() => setShowGoogleModal(false)}>
                Close
              </button>
            </div>
            <p className="card-subtitle">
              Choose or enter your Google account (local OAuth sandbox — add <code>GOOGLE_CLIENT_ID</code> for production OAuth).
            </p>
            <form onSubmit={(e) => void handleGoogleSubmit(e)} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <label className="field">
                <span>Google Name</span>
                <input
                  className="input"
                  type="text"
                  value={googleName}
                  onChange={(e) => setGoogleName(e.target.value)}
                  placeholder="Sakshi Sharma"
                  required
                />
              </label>
              <label className="field">
                <span>Gmail Address</span>
                <input
                  className="input"
                  type="email"
                  value={googleEmail}
                  onChange={(e) => setGoogleEmail(e.target.value)}
                  placeholder="sakshi@gmail.com"
                  required
                />
              </label>
              <button type="submit" className="btn btn-amber" disabled={submitting}>
                {submitting ? "Signing in..." : "Continue as Google User"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
