import { useEffect, useState } from "react";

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
      const data: HealthResponse = await res.json();
      setHealth(data);
      if (!res.ok) {
        setError(data.detail ?? `Backend returned HTTP ${res.status}`);
      }
    } catch (err) {
      setHealth(null);
      setError(err instanceof Error ? err.message : "Failed to reach backend");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchHealth();
  }, []);

  return (
    <main style={{ fontFamily: "system-ui, sans-serif", maxWidth: 640, margin: "48px auto", padding: "0 16px" }}>
      <h1>NextCode — Day 1 Connectivity Check</h1>
      <p>Verifies React (Vite) → FastAPI (/health) → PostgreSQL (SELECT 1).</p>

      <div style={{ border: "1px solid #d0d7de", borderRadius: 8, padding: 16, marginTop: 16 }}>
        {loading && <p>Checking backend &amp; database...</p>}
        {!loading && health && (
          <div>
            <p><strong>API Status:</strong> {health.status}</p>
            <p><strong>Database:</strong> {health.database}</p>
          </div>
        )}
        {!loading && error && (
          <p style={{ color: "#b91c1c" }}>
            <strong>Error:</strong> {error}
          </p>
        )}
        <button type="button" onClick={() => void fetchHealth()} style={{ marginTop: 12, padding: "8px 14px" }}>
          Re-check /health
        </button>
      </div>
    </main>
  );
}
