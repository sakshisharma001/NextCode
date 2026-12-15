import { useEffect, useState } from "react";
import { Coins, Crown, Flame, RefreshCw, Swords, Trophy } from "lucide-react";
import { apiFetch } from "../lib/api";
import type { LeaderboardResponse } from "../types/sheet";

interface LeaderboardViewProps {
  currentUserId: number;
  onChallengeArena: () => void;
}

export function LeaderboardView({ currentUserId, onChallengeArena }: LeaderboardViewProps) {
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadLeaderboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch("/api/learning/leaderboard");
      const payload = (await res.json()) as LeaderboardResponse & { detail?: string };
      if (!res.ok) {
        setError(payload.detail ?? `Failed to load leaderboard (HTTP ${res.status}).`);
        return;
      }
      setData(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error loading leaderboard.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLeaderboard();
  }, []);

  if (loading) {
    return (
      <div className="lc-card centered-card">
        <p className="card-subtitle">Loading NextCode Global Leaderboard...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="lc-card centered-card">
        <div className="alert alert-err">{error ?? "Leaderboard unavailable."}</div>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="lc-card">
        <div className="toolbar" style={{ marginBottom: 0 }}>
          <div>
            <div className="btn-row" style={{ marginBottom: 4 }}>
              <Crown size={18} style={{ color: "var(--lc-amber)" }} />
              <h2 className="card-title" style={{ margin: 0 }}>Global Leaderboard</h2>
              {data.current_user_rank && (
                <span className="badge badge-amber">Your Rank: #{data.current_user_rank}</span>
              )}
            </div>
            <p className="card-subtitle" style={{ margin: 0 }}>
              Ranked live by XP, NextCode Coins, Sheet Solved Count, Interview Twists, and 1v1 Arena Wins.
            </p>
          </div>

          <div className="btn-row">
            <button type="button" className="btn btn-amber btn-sm" onClick={onChallengeArena}>
              <Swords size={14} /> Battle in 1v1 Arena
            </button>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => void loadLeaderboard()}>
              <RefreshCw size={13} /> Refresh
            </button>
          </div>
        </div>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Rank</th>
              <th>Coder</th>
              <th>Title</th>
              <th>Solved</th>
              <th>Twists</th>
              <th>1v1 Wins</th>
              <th>Streak</th>
              <th>Coins</th>
              <th>XP</th>
            </tr>
          </thead>
          <tbody>
            {data.entries.map((entry) => {
              const isMe = entry.user_id === currentUserId;
              return (
                <tr key={entry.user_id} className={isMe ? "lb-row-me" : undefined}>
                  <td>
                    <span
                      className={
                        entry.rank === 1
                          ? "badge badge-amber"
                          : entry.rank === 2
                            ? "badge badge-blue"
                            : entry.rank === 3
                              ? "badge badge-green"
                              : "badge"
                      }
                    >
                      #{entry.rank}
                    </span>
                  </td>
                  <td>
                    <div className="btn-row">
                      <div className="saved-avatar">
                        {entry.avatar_url ? (
                          <img src={entry.avatar_url} alt={entry.name} className="avatar-img-cover" />
                        ) : (
                          entry.name.slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div>
                        <strong>{entry.name}</strong>
                        {isMe && <span className="badge badge-green" style={{ marginLeft: 6 }}>You</span>}
                      </div>
                    </div>
                  </td>
                  <td><span className="badge">{entry.rank_title}</span></td>
                  <td>{entry.solved_total}</td>
                  <td>{entry.twists_passed}</td>
                  <td>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                      <Trophy size={13} style={{ color: "var(--lc-green)" }} /> {entry.duel_wins}
                    </span>
                  </td>
                  <td>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                      <Flame size={13} style={{ color: "var(--lc-red)" }} /> {entry.streak_days}d
                    </span>
                  </td>
                  <td>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, color: "var(--lc-amber)", fontWeight: 700 }}>
                      <Coins size={13} /> {entry.coins}
                    </span>
                  </td>
                  <td><strong>{entry.xp}</strong></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
