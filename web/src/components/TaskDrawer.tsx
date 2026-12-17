import { FormEvent, useEffect, useState } from "react";
import { Column, Member, Priority, Task } from "../lib/api";
import { PRIORITY_LABEL } from "../lib/util";

interface Props {
  task: Task;
  projectKey: string;
  columns: Column[];
  members: Member[];
  canEdit: boolean;
  onClose: () => void;
  onSave: (patch: Record<string, unknown>) => Promise<void>;
  onMove: (columnId: string) => Promise<void>;
  onDelete: () => Promise<void>;
}

export default function TaskDrawer({ task, projectKey, columns, members, canEdit, onClose, onSave, onMove, onDelete }: Props) {
  const [title, setTitle] = useState(task.title);
  const [body, setBody] = useState(task.body);
  const [priority, setPriority] = useState<Priority>(task.priority);
  const [points, setPoints] = useState(task.points?.toString() ?? "");
  const [assigneeId, setAssigneeId] = useState(task.assigneeId ?? "");
  const [due, setDue] = useState(task.dueDate?.slice(0, 10) ?? "");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    await onSave({
      title: title.trim(),
      body,
      priority,
      points: points === "" ? null : Math.max(0, Math.round(Number(points))),
      assigneeId: assigneeId || null,
      dueDate: due ? new Date(due).toISOString() : null,
    });
    setBusy(false);
  }

  return (
    <div className="overlay drawer-overlay" onMouseDown={onClose}>
      <form className="drawer" onSubmit={submit} onMouseDown={(e) => e.stopPropagation()} aria-label="Task details">
        <header>
          <span className="card-id">{projectKey}-{task.number}</span>
          <button type="button" className="ghost" onClick={onClose}>Close</button>
        </header>

        <label>
          Title
          <input value={title} onChange={(e) => setTitle(e.target.value)} disabled={!canEdit} maxLength={200} required />
        </label>

        <label>
          Description
          <textarea rows={5} value={body} onChange={(e) => setBody(e.target.value)} disabled={!canEdit} placeholder="Add context, links or acceptance criteria" />
        </label>

        <div className="row">
          <label>
            Status
            <select value={task.columnId} disabled={!canEdit} onChange={(e) => onMove(e.target.value)}>
              {columns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label>
            Priority
            <select value={priority} disabled={!canEdit} onChange={(e) => setPriority(e.target.value as Priority)}>
              {(Object.keys(PRIORITY_LABEL) as Priority[]).map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
            </select>
          </label>
        </div>

        <div className="row">
          <label>
            Assignee
            <select value={assigneeId} disabled={!canEdit} onChange={(e) => setAssigneeId(e.target.value)}>
              <option value="">Unassigned</option>
              {members.map((m) => <option key={m.userId} value={m.userId}>{m.user.name}</option>)}
            </select>
          </label>
          <label>
            Story points
            <input type="number" min={0} value={points} disabled={!canEdit} onChange={(e) => setPoints(e.target.value)} />
          </label>
        </div>

        <label>
          Due date
          <input type="date" value={due} disabled={!canEdit} onChange={(e) => setDue(e.target.value)} />
        </label>

        {canEdit ? (
          <footer>
            <button className="primary" disabled={busy || !title.trim()}>{busy ? "Saving…" : "Save changes"}</button>
            {confirming ? (
              <button type="button" className="danger" onClick={onDelete}>Click again to delete</button>
            ) : (
              <button type="button" className="ghost danger-text" onClick={() => setConfirming(true)}>Delete task</button>
            )}
          </footer>
        ) : (
          <p className="muted">You have view-only access to this project.</p>
        )}
      </form>
    </div>
  );
}
