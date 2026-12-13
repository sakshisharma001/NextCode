import { useMemo, useState } from "react";
import type { RowStatus, SheetDetail, SheetRow } from "../types/sheet";

interface SheetTrackerProps {
  sheet: SheetDetail;
  onRowUpdated: (updatedRow: SheetRow) => void;
  onOpenProblem: (slug: string) => void;
}

function isSafeHttpUrl(rawUrl: string): boolean {
  return /^https?:\/\//i.test(rawUrl.trim());
}

export function SheetTracker({ sheet, onRowUpdated, onOpenProblem }: SheetTrackerProps) {
  const [groupByTopic, setGroupByTopic] = useState<boolean>(true);
  const [selectedTopic, setSelectedTopic] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | RowStatus>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [draftNotes, setDraftNotes] = useState<Record<number, string>>({});
  const [savingRowId, setSavingRowId] = useState<number | null>(null);
  const [savedRowId, setSavedRowId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const solvedCount = useMemo(
    () => sheet.rows.filter((r) => r.status === "solved").length,
    [sheet.rows]
  );

  const duplicateCount = useMemo(() => {
    const seen = new Set<string>();
    let dupes = 0;
    for (const row of sheet.rows) {
      const normalized = row.question.trim().toLowerCase();
      if (seen.has(normalized)) {
        dupes += 1;
      } else {
        seen.add(normalized);
      }
    }
    return dupes;
  }, [sheet.rows]);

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
      if (selectedTopic !== "ALL" && row.topic !== selectedTopic) {
        return false;
      }
      if (statusFilter !== "ALL" && row.status !== statusFilter) {
        return false;
      }
      if (query && !row.question.toLowerCase().includes(query) && !row.notes.toLowerCase().includes(query)) {
        return false;
      }
      return true;
    });
  }, [sheet.rows, selectedTopic, statusFilter, searchQuery]);

  // Preserve original first-appearance topic order and original row_order inside each topic.
  const topicGroups = useMemo(() => {
    const groups = new Map<string, SheetRow[]>();
    for (const row of filteredRows) {
      const list = groups.get(row.topic);
      if (list) {
        list.push(row);
      } else {
        groups.set(row.topic, [row]);
      }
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
        setError(payload.detail ?? `Failed to update row (HTTP ${response.status}).`);
        return;
      }
      onRowUpdated(payload);
      setSavedRowId(rowId);
      setTimeout(() => {
        setSavedRowId((current) => (current === rowId ? null : current));
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error while saving progress.");
    } finally {
      setSavingRowId(null);
    }
  };

  const renderRowsTable = (rows: SheetRow[], showTopicColumn: boolean) => (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Question</th>
            {showTopicColumn && <th>Topic</th>}
            <th>Track Mode</th>
            <th>Link</th>
            <th>Status</th>
            <th>Notes (Press Enter to Save)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const noteValue = draftNotes[row.id] ?? row.notes;
            const noteDirty = noteValue !== row.notes;
            const isSaving = savingRowId === row.id;

            return (
              <tr key={row.id}>
                <td className="row-index">{row.row_order + 1}</td>
                <td className="question-cell">{row.question}</td>
                {showTopicColumn && (
                  <td>
                    <span className="topic-tag">{row.topic}</span>
                  </td>
                )}
                <td>
                  {row.matched_problem_slug ? (
                    <button
                      type="button"
                      className="btn-match"
                      onClick={() => onOpenProblem(row.matched_problem_slug!)}
                    >
                      Matched • Open Editor
                    </button>
                  ) : (
                    <span className="mode-pill">External • Link + Notes</span>
                  )}
                </td>
                <td>
                  {row.link ? (
                    isSafeHttpUrl(row.link) ? (
                      <a href={row.link} target="_blank" rel="noreferrer" className="ext-link">
                        Open Link ↗
                      </a>
                    ) : (
                      <span className="muted">{row.link}</span>
                    )
                  ) : (
                    <span className="empty-cell">No link</span>
                  )}
                </td>
                <td>
                  <select
                    className={`status-select status-${row.status}`}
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
                  <div className="notes-cell">
                    <input
                      type="text"
                      className={`notes-input ${noteDirty ? "notes-dirty" : ""}`}
                      value={noteValue}
                      placeholder="Add approach or doubt note..."
                      onChange={(e) =>
                        setDraftNotes((prev) => ({ ...prev, [row.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && noteDirty && !isSaving) {
                          e.preventDefault();
                          void patchRow(row.id, { notes: noteValue });
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="btn-small"
                      disabled={isSaving || !noteDirty}
                      onClick={() => void patchRow(row.id, { notes: noteValue })}
                    >
                      {isSaving ? "..." : savedRowId === row.id ? "Saved ✓" : noteDirty ? "Save*" : "Save"}
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const progressPct = sheet.rows.length > 0 ? Math.round((solvedCount / sheet.rows.length) * 100) : 0;

  return (
    <section className="card">
      <div className="tracker-header">
        <div>
          <h2>{sheet.title}</h2>
          <p className="muted">
            Source: {sheet.filename} • Mapped: Question ({sheet.question_col}), Topic (
            {sheet.topic_col ?? "General"}), Link ({sheet.link_col ?? "None"})
            {duplicateCount > 0 ? ` • ${duplicateCount} duplicate title(s) preserved` : ""}
          </p>
        </div>

        <div className="progress-pill">
          <strong>
            Solved {solvedCount} / {sheet.rows.length}
          </strong>{" "}
          ({progressPct}%)
        </div>
      </div>

      <div className="tracker-controls">
        <div className="button-row">
          <button
            type="button"
            className={groupByTopic ? "btn-primary" : "btn-secondary"}
            onClick={() => setGroupByTopic(true)}
          >
            Topic-Wise (Original Order)
          </button>
          <button
            type="button"
            className={!groupByTopic ? "btn-primary" : "btn-secondary"}
            onClick={() => setGroupByTopic(false)}
          >
            Flat Sheet Order
          </button>
        </div>

        <div className="filter-group">
          <input
            type="search"
            className="search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search question or notes..."
            aria-label="Search questions or notes"
          />

          <select
            className="compact-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "ALL" | RowStatus)}
            aria-label="Filter by status"
          >
            <option value="ALL">All Statuses</option>
            <option value="todo">Todo</option>
            <option value="attempted">Attempted</option>
            <option value="solved">Solved</option>
          </select>

          <select
            className="compact-select"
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
        <div className="alert-error" role="alert">
          <strong>Save Error:</strong> {error}
        </div>
      )}

      {filteredRows.length === 0 ? (
        <p className="muted" style={{ marginTop: 18 }}>
          Is filter ke liye koi question nahi mila. Filter reset karke dekho.
        </p>
      ) : groupByTopic ? (
        <div className="topic-groups">
          {topicGroups.map(([topic, rows]) => {
            const topicSolved = rows.filter((r) => r.status === "solved").length;
            return (
              <div key={topic} className="topic-block">
                <div className="topic-block-header">
                  <h3>{topic}</h3>
                  <span className="pill">
                    {topicSolved} / {rows.length} solved
                  </span>
                </div>
                {renderRowsTable(rows, false)}
              </div>
            );
          })}
        </div>
      ) : (
        renderRowsTable(filteredRows, true)
      )}
    </section>
  );
}
