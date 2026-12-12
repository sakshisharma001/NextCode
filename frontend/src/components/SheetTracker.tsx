import { useMemo, useState } from "react";
import type { RowStatus, SheetDetail, SheetRow } from "../types/sheet";

interface SheetTrackerProps {
  sheet: SheetDetail;
  onRowUpdated: (updatedRow: SheetRow) => void;
}

function isSafeHttpUrl(rawUrl: string): boolean {
  return /^https?:\/\//i.test(rawUrl.trim());
}

export function SheetTracker({ sheet, onRowUpdated }: SheetTrackerProps) {
  const [groupByTopic, setGroupByTopic] = useState<boolean>(true);
  const [selectedTopic, setSelectedTopic] = useState<string>("ALL");
  const [draftNotes, setDraftNotes] = useState<Record<number, string>>({});
  const [savingRowId, setSavingRowId] = useState<number | null>(null);
  const [savedRowId, setSavedRowId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const solvedCount = useMemo(
    () => sheet.rows.filter((r) => r.status === "solved").length,
    [sheet.rows]
  );

  // Preserve original first-appearance topic order and original row_order inside each topic.
  const topicGroups = useMemo(() => {
    const groups = new Map<string, SheetRow[]>();
    for (const row of sheet.rows) {
      if (selectedTopic !== "ALL" && row.topic !== selectedTopic) {
        continue;
      }
      const list = groups.get(row.topic);
      if (list) {
        list.push(row);
      } else {
        groups.set(row.topic, [row]);
      }
    }
    return Array.from(groups.entries());
  }, [sheet.rows, selectedTopic]);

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

  const visibleFlatRows = useMemo(() => {
    if (selectedTopic === "ALL") {
      return sheet.rows;
    }
    return sheet.rows.filter((r) => r.topic === selectedTopic);
  }, [sheet.rows, selectedTopic]);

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
            <th>Link</th>
            <th>Status</th>
            <th>Notes</th>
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
                {showTopicColumn && <td><span className="topic-tag">{row.topic}</span></td>}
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
                    <span className="empty-cell">—</span>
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
                      className="notes-input"
                      value={noteValue}
                      placeholder="Add approach or doubt note..."
                      onChange={(e) =>
                        setDraftNotes((prev) => ({ ...prev, [row.id]: e.target.value }))
                      }
                    />
                    <button
                      type="button"
                      className="btn-small"
                      disabled={isSaving || !noteDirty}
                      onClick={() => void patchRow(row.id, { notes: noteValue })}
                    >
                      {isSaving ? "..." : savedRowId === row.id ? "Saved ✓" : "Save"}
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

        <label className="filter-label">
          <span>Filter Topic:</span>
          <select value={selectedTopic} onChange={(e) => setSelectedTopic(e.target.value)}>
            <option value="ALL">All Topics ({allTopics.length})</option>
            {allTopics.map((topic) => (
              <option key={topic} value={topic}>
                {topic}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && (
        <div className="alert-error" role="alert">
          <strong>Save Error:</strong> {error}
        </div>
      )}

      {groupByTopic ? (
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
        renderRowsTable(visibleFlatRows, true)
      )}
    </section>
  );
}
