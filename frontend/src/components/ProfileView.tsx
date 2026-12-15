import { ChangeEvent, useEffect, useRef, useState } from "react";
import { Award, Camera, CheckCircle2, Code2, Coins, Flame, Lock, ShieldCheck, Trophy } from "lucide-react";
import { apiFetch } from "../lib/api";
import type { AuthUser, ProfileResponse, SupportedLanguage } from "../types/sheet";

interface ProfileViewProps {
  onOpenProblem: (slug: string) => void;
  onOpenWeeklyTest: () => void;
  onAvatarUpdated?: (updatedUser: AuthUser) => void;
}

const LANG_DISPLAY: Record<SupportedLanguage, string> = {
  python: "Python 3",
  cpp: "C++",
  java: "Java",
  javascript: "JavaScript",
};

function heatClass(count: number): string {
  if (count >= 4) return "heatmap-cell lvl-4";
  if (count === 3) return "heatmap-cell lvl-3";
  if (count === 2) return "heatmap-cell lvl-2";
  if (count === 1) return "heatmap-cell lvl-1";
  return "heatmap-cell";
}

export function ProfileView({ onOpenProblem, onOpenWeeklyTest, onAvatarUpdated }: ProfileViewProps) {
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [tab, setTab] = useState<"submissions" | "weekly">("submissions");
  const [loading, setLoading] = useState<boolean>(true);
  const [uploadingAvatar, setUploadingAvatar] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleAvatarChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement("canvas");
            canvas.width = 160;
            canvas.height = 160;
            const ctx = canvas.getContext("2d");
            if (!ctx) {
              resolve(String(reader.result));
              return;
            }
            const side = Math.min(img.width, img.height);
            const sx = (img.width - side) / 2;
            const sy = (img.height - side) / 2;
            ctx.drawImage(img, sx, sy, side, side, 0, 0, 160, 160);
            resolve(canvas.toDataURL("image/jpeg", 0.85));
          };
          img.onerror = reject;
          img.src = String(reader.result);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const res = await apiFetch("/api/learning/profile/avatar", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatar_url: dataUrl }),
      });
      if (res.ok) {
        const updatedUser = (await res.json()) as AuthUser;
        setProfile((prev) => (prev ? { ...prev, user: updatedUser } : prev));
        onAvatarUpdated?.(updatedUser);
      }
    } catch {
      setError("Could not upload profile picture.");
    } finally {
      setUploadingAvatar(false);
    }
  };

  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch("/api/learning/profile");
        const payload = (await res.json()) as ProfileResponse & { detail?: string };
        if (!res.ok) {
          if (active) setError(payload.detail ?? `Failed to load profile (HTTP ${res.status}).`);
          return;
        }
        if (active) setProfile(payload);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Network error loading profile.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadProfile();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="lc-card centered-card">
        <p className="card-subtitle">Loading your LeetCode-style profile...</p>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="lc-card centered-card">
        <div className="alert alert-err">{error ?? "Profile unavailable."}</div>
      </div>
    );
  }

  const initials = profile.user.name
    .split(/\s+/)
    .map((p) => p[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const ratio = profile.sheet_total > 0 ? Math.min(1, profile.sheet_solved / profile.sheet_total) : 0;
  const dashOffset = circumference * (1 - ratio);

  return (
    <div className="profile-layout">
      <aside style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="lc-card">
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 14 }}>
            <div className="avatar-upload-wrap">
              <div className="profile-avatar">
                {profile.user.avatar_url ? (
                  <img src={profile.user.avatar_url} alt={profile.user.name} className="avatar-img-cover" />
                ) : (
                  initials || "NC"
                )}
              </div>
              <button
                type="button"
                className="avatar-edit-btn"
                disabled={uploadingAvatar}
                onClick={() => fileInputRef.current?.click()}
                title="Upload profile picture"
              >
                <Camera size={12} />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={(e) => void handleAvatarChange(e)}
              />
            </div>
            <div>
              <h2 className="card-title" style={{ margin: 0 }}>{profile.user.name}</h2>
              <div className="card-subtitle" style={{ margin: "2px 0 6px" }}>{profile.user.email}</div>
              <div className="btn-row">
                <span className="badge badge-amber">{profile.rank_title}</span>
                {profile.user.phone_verified && (
                  <span className="badge badge-green">
                    <ShieldCheck size={11} /> OTP Verified
                  </span>
                )}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div className="stat-row">
              <span style={{ color: "var(--text-muted)", display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Coins size={14} style={{ color: "var(--lc-amber)" }} /> NextCode Coins
              </span>
              <strong style={{ color: "var(--lc-amber)" }}>{profile.coins}</strong>
            </div>
            <div className="stat-row">
              <span style={{ color: "var(--text-muted)", display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Flame size={14} style={{ color: "var(--lc-red)" }} /> Active Streak
              </span>
              <strong>{profile.streak_days} day{profile.streak_days === 1 ? "" : "s"}</strong>
            </div>
            <div className="stat-row">
              <span style={{ color: "var(--text-muted)", display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Trophy size={14} style={{ color: "var(--lc-green)" }} /> Total XP
              </span>
              <strong>{profile.xp} XP</strong>
            </div>
          </div>
        </div>

        <div className="lc-card">
          <div className="btn-row" style={{ marginBottom: 10 }}>
            <Code2 size={16} style={{ color: "var(--lc-blue)" }} />
            <h3 className="card-title" style={{ margin: 0 }}>Accepted by Language</h3>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {(Object.keys(LANG_DISPLAY) as SupportedLanguage[]).map((lang) => (
              <div key={lang} className="stat-row">
                <span>{LANG_DISPLAY[lang]}</span>
                <span className="badge">{profile.language_counts[lang] ?? 0} solved</span>
              </div>
            ))}
          </div>
        </div>
      </aside>

      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="lc-card">
          <div className="ring-row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
            <div className="ring-row">
              <div className="ring-svg-wrap">
                <svg width="88" height="88" viewBox="0 0 88 88">
                  <circle className="ring-track" cx="44" cy="44" r={radius} strokeWidth="7" fill="none" />
                  <circle
                    className="ring-fill"
                    cx="44"
                    cy="44"
                    r={radius}
                    strokeWidth="7"
                    fill="none"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                  />
                </svg>
                <div className="ring-center">
                  <div className="ring-value">{profile.solved_total}</div>
                  <div className="ring-label">Solved</div>
                </div>
              </div>

              <div>
                <h3 className="card-title" style={{ margin: "0 0 4px" }}>Sheet &amp; Problem Mastery</h3>
                <p className="card-subtitle" style={{ margin: "0 0 8px" }}>
                  Sheet Progress: {profile.sheet_solved}/{profile.sheet_total} rows marked Solved
                </p>
                <div className="btn-row">
                  <span className="badge badge-green">Easy: {profile.easy_solved}</span>
                  <span className="badge badge-amber">Medium: {profile.medium_solved}</span>
                  <span className="badge badge-blue">Twists Cleared: {profile.twists_passed}</span>
                </div>
              </div>
            </div>

            <button type="button" className="btn btn-amber btn-sm" onClick={onOpenWeeklyTest}>
              <Trophy size={14} /> Take Weekly Test
            </button>
          </div>
        </div>

        <div className="lc-card">
          <div className="toolbar">
            <h3 className="card-title" style={{ margin: 0 }}>12-Week Coding Activity</h3>
            <span className="card-subtitle" style={{ margin: 0 }}>
              Submissions, Interview Twists &amp; Weekly Tests
            </span>
          </div>
          <div className="heatmap-grid" aria-label="12 week activity heatmap">
            {profile.activity_calendar.map((day) => (
              <div
                key={day.date}
                className={heatClass(day.count)}
                title={`${day.date}: ${day.count} action${day.count === 1 ? "" : "s"}`}
              />
            ))}
          </div>
        </div>

        <div className="lc-card">
          <div className="toolbar">
            <div className="btn-row">
              <Award size={16} style={{ color: "var(--lc-amber)" }} />
              <h3 className="card-title" style={{ margin: 0 }}>Badges &amp; Milestones</h3>
            </div>
            <span className="badge">
              {profile.badges.filter((b) => b.unlocked).length}/{profile.badges.length} Unlocked
            </span>
          </div>

          <div className="badge-grid">
            {profile.badges.map((b) => (
              <div key={b.id} className={b.unlocked ? "badge-card" : "badge-card badge-card-locked"}>
                <div className="toolbar" style={{ marginBottom: 0 }}>
                  <strong style={{ fontSize: "0.86rem", display: "inline-flex", alignItems: "center", gap: 6 }}>
                    {b.unlocked ? (
                      <CheckCircle2 size={14} style={{ color: "var(--lc-green)" }} />
                    ) : (
                      <Lock size={14} />
                    )}
                    {b.title}
                  </strong>
                  <span className="badge">+{b.reward_coins}</span>
                </div>
                <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>{b.description}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="lc-card">
          <div className="toolbar">
            <div className="segmented">
              <button
                type="button"
                className={tab === "submissions" ? "seg-btn seg-btn-active" : "seg-btn"}
                onClick={() => setTab("submissions")}
              >
                Recent Submissions ({profile.recent_submissions.length})
              </button>
              <button
                type="button"
                className={tab === "weekly" ? "seg-btn seg-btn-active" : "seg-btn"}
                onClick={() => setTab("weekly")}
              >
                Weekly Tests ({profile.weekly_history.length})
              </button>
            </div>
          </div>

          {tab === "submissions" ? (
            profile.recent_submissions.length === 0 ? (
              <p className="card-subtitle">No submissions yet. Solve any problem from your Sheet!</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {profile.recent_submissions.map((s) => (
                  <div key={s.id} className="stat-row">
                    <button
                      type="button"
                      className="q-title-btn"
                      onClick={() => onOpenProblem(s.problem_slug)}
                    >
                      {s.problem_title}
                    </button>
                    <div className="btn-row">
                      <span className="badge">{LANG_DISPLAY[s.language]}</span>
                      <strong style={{ color: s.verdict === "Accepted" ? "var(--lc-green)" : "var(--lc-red)" }}>
                        {s.verdict} ({s.passed_count}/{s.total_count})
                      </strong>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : profile.weekly_history.length === 0 ? (
            <p className="card-subtitle">No Weekly Tests completed yet. Try one to earn Coins!</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {profile.weekly_history.map((w) => (
                <div key={w.id} className="stat-row">
                  <strong>{w.week_key} Revision</strong>
                  <div className="btn-row">
                    <span className="badge">{w.correct_count}/{w.question_count} correct</span>
                    <span className="badge badge-amber">+{w.coins_earned} Coins</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
