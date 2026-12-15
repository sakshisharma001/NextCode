import { Fragment, useMemo, useState } from "react";
import { apiFetch } from "../lib/api";
import type { RowStatus, SheetDetail, SheetRow, SheetSummary } from "../types/sheet";

interface SheetTrackerProps {
  sheet: SheetDetail;
  sheets: SheetSummary[];
  onSelectSheet: (sheetId: number) => void;
  onNewSheet: () => void;
  onRowUpdated: (updatedRow: SheetRow) => void;
  onOpenProblem: (
    slug: string,
    initialTab?: "description" | "submissions" | "twist",
    rowId?: number
  ) => void;
}

function isSafeHttpUrl(rawUrl: string): boolean {
  return /^https?:\/\//i.test(rawUrl.trim());
}

export function SheetTracker({
  sheet,
  sheets,
  onSelectSheet,
  onNewSheet,
  onRowUpdated,
  onOpenProblem,
}: SheetTrackerProps) {
  const [selectedTopic, setSelectedTopic] = useState<string>("ALL");
  const [bankFilter, setBankFilter] = useState<"ALL" | "IN_APP" | "CUSTOM">("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | RowStatus>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [openNoteRowId, setOpenNoteRowId] = useState<number | null>(null);
  const [draftNotes, setDraftNotes] = useState<Record<number, string>>({});
  const [savingRowId, setSavingRowId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const solvedCount = useMemo(
    () => sheet.rows.filter((r) => r.status === "solved").length,
    [sheet.rows]
  );
  const attemptedCount = useMemo(
    () => sheet.rows.filter((r) => r.status === "attempted").length,
    [sheet.rows]
  );
  const customCount = useMemo(
    () => sheet.rows.filter((r) => !r.matched_problem_slug).length,
    [sheet.rows]
  );

  const topicCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of sheet.rows) {
      counts.set(row.topic, (counts.get(row.topic) ?? 0) + 1);
    }
    return Array.from(counts.entries());
  }, [sheet.rows]);

  const filteredRows = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return sheet.rows.filter((row) => {
      if (bankFilter === "IN_APP" && !row.matched_problem_slug) return false;
      if (bankFilter === "CUSTOM" && row.matched_problem_slug) return false;
      if (selectedTopic !== "ALL" && row.topic !== selectedTopic) return false;
      if (statusFilter !== "ALL" && row.status !== statusFilter) return false;
      if (query && !row.question.toLowerCase().includes(query) && !row.notes.toLowerCase().includes(query)) {
        return false;
      }
      return true;
    });
  }, [sheet.rows, bankFilter, selectedTopic, statusFilter, searchQuery]);

  const patchRow = async (rowId: number, updates: { status?: RowStatus; notes?: string }) => {
    setSavingRowId(rowId);
    setError(null);
    try {
      const response = await apiFetch(`/api/sheets/rows/${rowId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      const payload = (await response.json()) as SheetRow & { detail?: string };
      if (!response.ok) {
        setError(payload.detail ?? `Save failed (HTTP ${response.status}).`);
        return;
      }
      onRowUpdated(payload);
      if (updates.notes !== undefined) {
        setOpenNoteRowId(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error while saving.");
    } finally {
      setSavingRowId(null);
    }
  };

  const total = sheet.rows.length;
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const progressRatio = total > 0 ? solvedCount / total : 0;
  const strokeDashoffset = circumference * (1 - progressRatio);

  return (
    <div className="problemset-layout">
      <div>
        <div className="topic-chips" role="tablist" aria-label="Filter by topic">
          <button
            type="button"
            className={selectedTopic === "ALL" ? "topic-chip topic-chip-active" : "topic-chip"}
            onClick={() => setSelectedTopic("ALL")}
          >
            All Topics <span className="chip-count">{total}</span>
          </button>
          {topicCounts.map(([topic, count]) => (
            <button
              key={topic}
              type="button"
              className={selectedTopic === topic ? "topic-chip topic-chip-active" : "topic-chip"}
              onClick={() => setSelectedTopic(topic)}
            >
              {topic} <span className="chip-count">{count}</span>
            </button>
          ))}
        </div>

        <div className="toolbar">
          <div className="btn-row">
            <input
              type="search"
              className="search-box"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search questions..."
              aria-label="Search questions"
            />

            <div className="segmented">
              {(["ALL", "todo", "attempted", "solved"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  className={statusFilter === st ? "seg-btn seg-btn-active" : "seg-btn"}
                  onClick={() => setStatusFilter(st)}
                >
                  {st === "ALL" ? "All" : st.charAt(0).toUpperCase() + st.slice(1)}
                </button>
              ))}
            </div>

            {customCount > 0 && (
              <div className="segmented">
                <button
                  type="button"
                  className={bankFilter === "ALL" ? "seg-btn seg-btn-active" : "seg-btn"}
                  onClick={() => setBankFilter("ALL")}
                >
                  All
                </button>
                <button
                  type="button"
                  className={bankFilter === "IN_APP" ? "seg-btn seg-btn-active" : "seg-btn"}
                  onClick={() => setBankFilter("IN_APP")}
                >
                  In-App
                </button>
                <button
                  type="button"
                  className={bankFilter === "CUSTOM" ? "seg-btn seg-btn-active" : "seg-btn"}
                  onClick={() => setBankFilter("CUSTOM")}
                >
                  Custom ({customCount})
                </button>
              </div>
            )}
          </div>

          <button type="button" className="btn btn-amber btn-sm" onClick={onNewSheet}>
            + Import Sheet
          </button>
        </div>

        {error && (
          <div className="alert alert-err" style={{ marginBottom: 12 }} role="alert">
            {error}
          </div>
        )}

        <div className="table-shell">
          <table>
            <thead>
              <tr>
                <th style={{ width: 112 }}>Status</th>
                <th>Title</th>
                <th style={{ width: 96 }}>Difficulty</th>
                <th>Topic</th>
                <th style={{ textAlign: "right" }}>Practice</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", color: "var(--text-muted)", padding: 28 }}>
                    No questions match your current filters.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const noteOpen = openNoteRowId === row.id;
                  const noteValue = draftNotes[row.id] ?? row.notes;
                  const isSaving = savingRowId === row.id;
                  const diffClass =
                    row.difficulty === "Easy"
                      ? "diff-easy"
                      : row.difficulty === "Medium"
                        ? "diff-medium"
                        : "";

                  return (
                    <Fragment key={row.id}>
                      <tr>
                        <td>
                          <select
                            className={`status-pill-select status-${row.status}`}
                            value={row.status}
                            disabled={isSaving}
                            onChange={(e) => void patchRow(row.id, { status: e.target.value as RowStatus })}
                            aria-label={`Status for ${row.question}`}
                          >
                            <option value="todo">○ Todo</option>
                            <option value="attempted">◐ Tried</option>
                            <option value="solved">✓ Solved</option>
                          </select>
                        </td>

                        <td>
                          {row.matched_problem_slug ? (
                            <button
                              type="button"
                              className="q-title-btn"
                              onClick={() => onOpenProblem(row.matched_problem_slug!, "description", row.id)}
                            >
                              {row.row_order + 1}. {row.question}
                            </button>
                          ) : (
                            <div className="btn-row">
                              <span>
                                {row.row_order + 1}. {row.question}
                              </span>
                              <span className="badge">Custom Link</span>
                            </div>
                          )}
                        </td>

                        <td>
                          {row.difficulty ? (
                            <span className={diffClass}>{row.difficulty}</span>
                          ) : (
                            <span style={{ color: "var(--text-muted)" }}>—</span>
                          )}
                        </td>

                        <td>
                          <span className="badge">{row.topic}</span>
                        </td>

                        <td style={{ textAlign: "right" }}>
                          <div className="btn-row" style={{ justifyContent: "flex-end" }}>
                            {row.matched_problem_slug ? (
                              <>
                                <button
                                  type="button"
                                  className="btn btn-green btn-sm"
                                  onClick={() => onOpenProblem(row.matched_problem_slug!, "description", row.id)}
                                >
                                  Solve
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-indigo btn-sm"
                                  onClick={() => onOpenProblem(row.matched_problem_slug!, "twist", row.id)}
                                >
                                  Twist
                                </button>
                              </>
                            ) : (
                              row.link &&
                              isSafeHttpUrl(row.link) && (
                                <a
                                  href={row.link}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="btn btn-soft btn-sm"
                                  style={{ textDecoration: "none" }}
                                >
                                  Open ↗
                                </a>
                              )
                            )}

                            <button
                              type="button"
                              className={row.notes ? "btn btn-soft btn-sm" : "btn btn-ghost btn-sm"}
                              onClick={() => setOpenNoteRowId(noteOpen ? null : row.id)}
                            >
                              {row.notes ? "Note ✓" : "+ Note"}
                            </button>
                          </div>
                        </td>
                      </tr>

                      {noteOpen && (
                        <tr className="note-drawer-row">
                          <td colSpan={5}>
                            <div className="note-editor">
                              <input
                                type="text"
                                className="input"
                                value={noteValue}
                                placeholder="Write quick note or reminder..."
                                onChange={(e) =>
                                  setDraftNotes((prev) => ({ ...prev, [row.id]: e.target.value }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" && !isSaving) {
                                    e.preventDefault();
                                    void patchRow(row.id, { notes: noteValue });
                                  }
                                }}
                              />
                              <button
                                type="button"
                                className="btn btn-green btn-sm"
                                disabled={isSaving}
                                onClick={() => void patchRow(row.id, { notes: noteValue })}
                              >
                                {isSaving ? "..." : "Save"}
                              </button>
                              <button
                                type="button"
                                className="btn btn-soft btn-sm"
                                onClick={() => setOpenNoteRowId(null)}
                              >
                                Close
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <aside className="lc-card ring-card">
        <div>
          <span className="badge badge-amber">Active Sheet</span>
          <h3 style={{ margin: "8px 0 4px", fontSize: "1.02rem" }}>{sheet.title}</h3>
          {sheets.length > 1 && (
            <select
              className="select"
              style={{ marginTop: 6 }}
              value={sheet.id}
              onChange={(e) => onSelectSheet(Number(e.target.value))}
              aria-label="Switch saved sheet"
            >
              {sheets.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} ({s.solved_count}/{s.total_rows})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="ring-row">
          <svg className="ring-svg" viewBox="0 0 84 84">
            <circle className="ring-track" cx="42" cy="42" r={radius} />
            <circle
              className="ring-fill"
              cx="42"
              cy="42"
              r={radius}
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
            />
          </svg>
          <div>
            <div style={{ fontSize: "1.45rem", fontWeight: 700 }}>
              {solvedCount} <span style={{ fontSize: "0.92rem", color: "var(--text-muted)" }}>/ {total}</span>
            </div>
            <div className="card-subtitle">Solved</div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div className="stat-row">
            <span style={{ color: "var(--lc-green)" }}>Solved</span>
            <strong>{solvedCount}</strong>
          </div>
          <div className="stat-row">
            <span style={{ color: "var(--lc-amber)" }}>Attempted</span>
            <strong>{attemptedCount}</strong>
          </div>
          <div className="stat-row">
            <span style={{ color: "var(--text-muted)" }}>Remaining</span>
            <strong>{Math.max(0, total - solvedCount - attemptedCount)}</strong>
          </div>
        </div>
      </aside>
    </div>
  );
}
