import { useEffect, useState } from "react";
import { SheetUploadPreview } from "./components/SheetUploadPreview";
import "./styles.css";

interface HealthResponse {
  status: string;
  database: string;
  detail?: string;
}

export default function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchHealth = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/health");
      const data = (await res.json()) as HealthResponse;
      setHealth(data);
      if (!res.ok) {
        setError(data.detail ?? `HTTP ${res.status}`);
      }
    } catch (err) {
      setHealth(null);
      setError(err instanceof Error ? err.message : "Backend unreachable");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchHealth();
  }, []);

  const badgeClass = loading
    ? "health-badge"
    : health?.database === "connected"
      ? "health-badge health-ok"
      : health
        ? "health-badge health-warn"
        : "health-badge health-err";

  return (
    <main className="page">
      <header className="topbar">
        <div>
          <h1>NextCode</h1>
          <p className="subtitle">Sheet-First Multilingual DSA Placement Prep</p>
        </div>

        <div className={badgeClass} title={error ?? undefined}>
          <span>
            {loading
              ? "Checking API..."
              : health?.database === "connected"
                ? "API + PostgreSQL Connected"
                : health
                  ? "API Ready (DB Disconnected)"
                  : "Backend Unreachable"}
          </span>
          <button type="button" className="link-btn" onClick={() => void fetchHealth()}>
            Refresh
          </button>
        </div>
      </header>

      <SheetUploadPreview />
    </main>
  );
}
