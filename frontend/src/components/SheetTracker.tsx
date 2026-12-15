import { Fragment, useMemo, useState } from "react";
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
  const [groupByTopic, setGroupByTopic] = useState<boolean>(true);
  const [bankFilter, setBankFilter] = useState<"ALL" | "IN_APP" | "CUSTOM">("ALL");
  const [selectedTopic, setSelectedTopic] = useState<string>("ALL");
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

  const customCount = useMemo(
    () => sheet.rows.filter((r) => !r.matched_problem_slug).length,
    [sheet.rows]
  );

  const allTopics = useMemo(() => {
    const seen = new Set<string>();
    const ordered: string[] = [];
    for (const row of sheet.rows) {
      if (!seen.has(row.topic)) {
        seen.add(row.topic);
        ordered.push(row.topic);
      }
    }
    return ordered;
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

  const topicGroups = useMemo(() => {
    const groups = new Map<string, SheetRow[]>();
    for (const row of filteredRows) {
      const list = groups.get(row.topic);
      if (list) list.push(row);
      else groups.set(row.topic, [row]);
    }
    return Array.from(groups.entries());
  }, [filteredRows]);

  const patchRow = async (rowId: number, updates: { status?: RowStatus; notes?: string }) => {
    setSavingRowId(rowId);
    setError(null);
    try {
      const response = await fetch(`/api/sheets/rows/${rowId}`, {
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

  const progressPct = sheet.rows.length > 0 ? Math.round((solvedCount / sheet.rows.length) * 100) : 0;

  const renderRowsTable = (rows: SheetRow[], showTopic: boolean) => (
    <div className="table-shell">
      <table>
        <thead>
          <tr>
            <th style={{ width: 46 }}>#</th>
            <th>Status</th>
            <th>Question</th>
            {showTopic && <th>Topic</th>}
            <th style={{ textAlign: "right" }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const noteOpen = openNoteRowId === row.id;
            const noteValue = draftNotes[row.id] ?? row.notes;
            const isSaving = savingRowId === row.id;

            return (
              <Fragment key={row.id}>
                <tr>
                  <td style={{ color: "var(--text-muted)" }}>{row.row_order + 1}</td>
                  <td style={{ width: 130 }}>
                    <select
                      className={`status-pill-select status-${row.status}`}
                      value={row.status}
                      disabled={isSaving}
                      onChange={(e) => void patchRow(row.id, { status: e.target.value as RowStatus })}
                      aria-label={`Status for ${row.question}`}
                    >
                      <option value="todo">Todo</option>
                      <option value="attempted">Attempted</option>
                      <option value="solved">Solved</option>
                    </select>
                  </td>
                  <td>
                    <div className="btn-row" style={{ gap: 8 }}>
                      {row.matched_problem_slug ? (
                        <>
                          <button
                            type="button"
                            className="q-title-btn"
                            onClick={() => onOpenProblem(row.matched_problem_slug!, "description", row.id)}
                          >
                            {row.question}
                          </button>
                          <span className="badge badge-green">In-App</span>
                        </>
                      ) : (
                        <>
                          <span style={{ fontWeight: 500 }}>{row.question}</span>
                          <span className="badge">Custom Link</span>
                        </>
                      )}
                    </div>
                  </td>
                  {showTopic && (
                    <td>
                      <span className="badge">{row.topic}</span>
                    </td>
                  )}
                  <td style={{ textAlign: "right" }}>
                    <div className="btn-row" style={{ justifyContent: "flex-end" }}>
                      {row.matched_problem_slug ? (
                        <>
                          <button
                            type="button"
                            className="btn btn-blue btn-sm"
                            onClick={() => onOpenProblem(row.matched_problem_slug!, "description", row.id)}
                          >
                            Code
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
                            className="btn btn-outline btn-sm"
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
                    <td colSpan={showTopic ? 5 : 4}>
                      <div className="note-editor">
                        <input
                          type="text"
                          className="input"
                          value={noteValue}
                          placeholder="Write quick approach or reminder note..."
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
                          className="btn btn-blue btn-sm"
                          disabled={isSaving}
                          onClick={() => void patchRow(row.id, { notes: noteValue })}
                        >
                          {isSaving ? "Saving..." : "Save"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-soft btn-sm"
                          onClick={() => setOpenNoteRowId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <section className="apple-card">
      <div className="tracker-top">
        <div className="btn-row" style={{ gap: 12 }}>
          <h2 className="card-title">{sheet.title}</h2>
          {sheets.length > 1 && (
            <select
              className="select-compact"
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

        <div className="btn-row" style={{ gap: 14 }}>
          <div className="progress-wrap">
            <div className="progress-bar-bg">
              <div className="progress-bar-fill" style={{ width: `${progressPct}%` }} />
            </div>
            <span style={{ fontSize: "0.84rem", fontWeight: 600 }}>
              {solvedCount}/{sheet.rows.length} Solved
            </span>
          </div>
          <button type="button" className="btn btn-dark btn-sm" onClick={onNewSheet}>
            + Import Sheet
          </button>
        </div>
      </div>

      <div className="toolbar">
        <div className="btn-row">
          {customCount > 0 && (
            <div className="segmented">
              <button
                type="button"
                className={bankFilter === "ALL" ? "seg-btn seg-btn-active" : "seg-btn"}
                onClick={() => setBankFilter("ALL")}
              >
                All ({sheet.rows.length})
              </button>
              <button
                type="button"
                className={bankFilter === "IN_APP" ? "seg-btn seg-btn-active" : "seg-btn"}
                onClick={() => setBankFilter("IN_APP")}
              >
                In-App Labs ({sheet.rows.length - customCount})
              </button>
              <button
                type="button"
                className={bankFilter === "CUSTOM" ? "seg-btn seg-btn-active" : "seg-btn"}
                onClick={() => setBankFilter("CUSTOM")}
              >
                Custom Links ({customCount})
              </button>
            </div>
          )}

          <div className="segmented">
            <button
              type="button"
              className={groupByTopic ? "seg-btn seg-btn-active" : "seg-btn"}
              onClick={() => setGroupByTopic(true)}
            >
              By Topic
            </button>
            <button
              type="button"
              className={!groupByTopic ? "seg-btn seg-btn-active" : "seg-btn"}
              onClick={() => setGroupByTopic(false)}
            >
              Sheet Order
            </button>
          </div>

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
        </div>

        <div className="btn-row">
          <input
            type="search"
            className="search-box"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search problems..."
            aria-label="Search problems"
          />

          <select
            className="select-compact"
            value={selectedTopic}
            onChange={(e) => setSelectedTopic(e.target.value)}
            aria-label="Filter by topic"
          >
            <option value="ALL">All Topics ({allTopics.length})</option>
            {allTopics.map((topic) => (
              <option key={topic} value={topic}>
                {topic}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="alert alert-err" style={{ marginTop: 14 }} role="alert">
          {error}
        </div>
      )}

      {filteredRows.length === 0 ? (
        <p className="card-subtitle" style={{ marginTop: 24 }}>
          No matching problems found. Try clearing your filters.
        </p>
      ) : groupByTopic ? (
        <div>
          {topicGroups.map(([topic, rows]) => {
            const topicSolved = rows.filter((r) => r.status === "solved").length;
            return (
              <div key={topic} className="topic-section">
                <div className="topic-head">
                  <h3>{topic}</h3>
                  <span className="badge">
                    {topicSolved} / {rows.length}
                  </span>
                </div>
                {renderRowsTable(rows, false)}
              </div>
            );
          })}
        </div>
      ) : (
        <div style={{ marginTop: 16 }}>{renderRowsTable(filteredRows, true)}</div>
      )}
    </section>
  );
}
