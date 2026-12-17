import { DragEvent, FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useOutletContext, useParams } from "react-router-dom";
import { api, del, Member, patch, post, Priority, Project, Role, Task } from "../lib/api";
import { useAuth } from "../lib/auth";
import { subscribe } from "../lib/realtime";
import { useToast } from "../lib/toast";
import { formatDue, isOverdue, PRIORITY_LABEL } from "../lib/util";
import ActivityPanel from "../components/ActivityPanel";
import Avatar from "../components/Avatar";
import TaskDrawer from "../components/TaskDrawer";
import type { LayoutContext } from "./AppLayout";

export default function BoardPage() {
  const { projectId } = useParams();
  // Keyed so switching projects resets all board state.
  return <Board key={projectId} projectId={projectId!} />;
}

/** Move a task locally so the UI responds before the server confirms. */
function applyMove(p: Project, taskId: string, colId: string, beforeId: string | null): Project {
  let moving = undefined as Task | undefined;
  const stripped = p.columns.map((c) => ({
    ...c,
    tasks: c.tasks.filter((t) => {
      if (t.id === taskId) { moving = t; return false; }
      return true;
    }),
  }));
  if (!moving) return p;
  const task: Task = { ...(moving as Task), columnId: colId };
  return {
    ...p,
    columns: stripped.map((c) => {
      if (c.id !== colId) return c;
      const tasks = [...c.tasks];
      const i = beforeId ? tasks.findIndex((t) => t.id === beforeId) : -1;
      tasks.splice(i >= 0 ? i : tasks.length, 0, task);
      return { ...c, tasks };
    }),
  };
}

function Board({ projectId }: { projectId: string }) {
  const { user } = useAuth();
  const toast = useToast();
  const { loaded } = useOutletContext<LayoutContext>();

  const [project, setProject] = useState<Project | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);

  const [query, setQuery] = useState("");
  const [priority, setPriority] = useState<"" | Priority>("");
  const [mineOnly, setMineOnly] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showActivity, setShowActivity] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<{ colId: string; beforeId: string | null } | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [inviting, setInviting] = useState(false);
  const [invite, setInvite] = useState<{ email: string; role: Role }>({ email: "", role: "MEMBER" });

  const load = useCallback(async () => {
    try {
      const [p, m] = await Promise.all([
        api<Project>(`/projects/${projectId}`),
        api<Member[]>(`/projects/${projectId}/members`),
      ]);
      setProject(p);
      setMembers(m);
      setVersion((v) => v + 1);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [projectId]);

  useEffect(() => {
    load();
    return subscribe(projectId, load);
  }, [projectId, load]);

  const myRole = members.find((m) => m.userId === user?.id)?.role;
  const canEdit = !!myRole && myRole !== "VIEWER";
  const canInvite = myRole === "OWNER" || myRole === "ADMIN";

  const total = project?.columns.reduce((n, c) => n + c.tasks.length, 0) ?? 0;
  const doneCount = project?.columns.at(-1)?.tasks.length ?? 0;
  const lastColId = project?.columns.at(-1)?.id;

  const selected = useMemo(
    () => project?.columns.flatMap((c) => c.tasks).find((t) => t.id === selectedId) ?? null,
    [project, selectedId]
  );

  const matches = (t: Task) => {
    const q = query.trim().toLowerCase();
    if (q && !t.title.toLowerCase().includes(q) && !`${project?.key}-${t.number}`.toLowerCase().includes(q)) return false;
    if (priority && t.priority !== priority) return false;
    if (mineOnly && t.assigneeId !== user?.id) return false;
    return true;
  };

  async function run(action: () => Promise<unknown>) {
    try {
      await action();
      await load();
    } catch (e) {
      toast((e as Error).message);
      await load();
    }
  }

  async function drop(colId: string, beforeId: string | null) {
    const id = dragId;
    setDragId(null);
    setOver(null);
    if (!id || !project || id === beforeId) return;
    const previous = project;
    setProject(applyMove(project, id, colId, beforeId));
    try {
      await post(`/tasks/${id}/move`, { columnId: colId, beforeId });
    } catch (e) {
      setProject(previous);
      toast((e as Error).message);
    }
    load();
  }

  function onCardDragOver(e: DragEvent<HTMLElement>, colId: string, index: number, tasks: Task[]) {
    e.preventDefault();
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const below = e.clientY > rect.top + rect.height / 2;
    const beforeId = below ? tasks[index + 1]?.id ?? null : tasks[index].id;
    setOver((o) => (o?.colId === colId && o.beforeId === beforeId ? o : { colId, beforeId }));
  }

  async function addTask(e: FormEvent, columnId: string) {
    e.preventDefault();
    const title = draft.trim();
    if (!title) return;
    setDraft("");
    await run(() => post(`/projects/${projectId}/tasks`, { columnId, title }));
  }

  async function sendInvite(e: FormEvent) {
    e.preventDefault();
    try {
      await post(`/projects/${projectId}/members`, invite);
      toast(`Added ${invite.email} to the project`);
      setInvite({ email: "", role: "MEMBER" });
      setInviting(false);
      load();
    } catch (err) {
      toast((err as Error).message);
    }
  }

  if (failed && !project) return <p className="empty">You can't open this project. It may have been removed, or you may not have access.</p>;
  if (!project || !loaded) return <p className="empty">Loading board…</p>;

  return (
    <div className={showActivity ? "boardpage with-activity" : "boardpage"}>
      <section className="boardmain">
        <header className="boardhead">
          <div>
            <h1>{project.name}</h1>
            <p className="muted">
              {doneCount} of {total} tasks done
              <span className="progress" aria-hidden="true"><i style={{ width: total ? `${(doneCount / total) * 100}%` : 0 }} /></span>
            </p>
          </div>
          <div className="team">
            {members.map((m) => <Avatar key={m.userId} name={m.user.name} size={28} />)}
            {canInvite && <button className="ghost" onClick={() => setInviting((v) => !v)}>Invite</button>}
          </div>
        </header>

        {inviting && (
          <form className="invite" onSubmit={sendInvite}>
            <input type="email" placeholder="Teammate's email" value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} required />
            <select value={invite.role} onChange={(e) => setInvite({ ...invite, role: e.target.value as Role })} aria-label="Role">
              <option value="ADMIN">Admin</option><option value="MEMBER">Member</option><option value="VIEWER">Viewer</option>
            </select>
            <button className="primary small">Add to project</button>
          </form>
        )}

        <div className="toolbar">
          <input type="search" placeholder="Filter tasks" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Filter tasks" />
          <select value={priority} onChange={(e) => setPriority(e.target.value as "" | Priority)} aria-label="Filter by priority">
            <option value="">Any priority</option>
            {(Object.keys(PRIORITY_LABEL) as Priority[]).map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
          </select>
          <button className={mineOnly ? "chip on" : "chip"} aria-pressed={mineOnly} onClick={() => setMineOnly((v) => !v)}>Assigned to me</button>
          <button className={showActivity ? "chip on" : "chip"} aria-pressed={showActivity} onClick={() => setShowActivity((v) => !v)}>Activity</button>
        </div>

        <div className="board">
          {project.columns.map((col) => {
            const full = col.wipLimit !== null && col.tasks.length >= col.wipLimit;
            const isOver = over?.colId === col.id;
            return (
              <section
                key={col.id}
                className={isOver ? "column over" : "column"}
                aria-label={col.name}
                onDragOver={(e) => { if (!canEdit) return; e.preventDefault(); setOver({ colId: col.id, beforeId: null }); }}
                onDrop={(e) => { e.preventDefault(); if (canEdit) drop(col.id, isOver ? over!.beforeId : null); }}
              >
                <h3>
                  {col.name}
                  <span className={full ? "count full" : "count"} title={col.wipLimit ? "Work-in-progress limit" : undefined}>
                    {col.tasks.length}{col.wipLimit ? ` / ${col.wipLimit}` : ""}
                  </span>
                </h3>

                <div className="cards">
                  {col.tasks.map((t, i) => {
                    if (!matches(t)) return null;
                    const overdue = !!t.dueDate && col.id !== lastColId && isOverdue(t.dueDate);
                    return (
                      <div key={t.id}>
                        {isOver && over!.beforeId === t.id && <div className="drop-line" />}
                        <article
                          className={`card prio-${t.priority.toLowerCase()}${dragId === t.id ? " dragging" : ""}`}
                          draggable={canEdit}
                          tabIndex={0}
                          onClick={() => setSelectedId(t.id)}
                          onKeyDown={(e) => e.key === "Enter" && setSelectedId(t.id)}
                          onDragStart={(e) => { e.dataTransfer.setData("text/plain", t.id); e.dataTransfer.effectAllowed = "move"; setDragId(t.id); }}
                          onDragEnd={() => { setDragId(null); setOver(null); }}
                          onDragOver={(e) => canEdit && onCardDragOver(e, col.id, i, col.tasks)}
                        >
                          <div className="card-top">
                            <span className="card-id">{project.key}-{t.number}</span>
                            {t.points != null && <span className="points" title="Story points">{t.points}</span>}
                          </div>
                          <p className="card-title">{t.title}</p>
                          <div className="card-foot">
                            {t.priority !== "MEDIUM" && <span className={`prio prio-${t.priority.toLowerCase()}`}>{PRIORITY_LABEL[t.priority]}</span>}
                            {t.dueDate && <span className={overdue ? "due overdue" : "due"}>{overdue ? "Overdue " : "Due "}{formatDue(t.dueDate)}</span>}
                            {t.assignee && <span className="push"><Avatar name={t.assignee.name} /></span>}
                          </div>
                        </article>
                      </div>
                    );
                  })}
                  {isOver && over!.beforeId === null && <div className="drop-line" />}
                </div>

                {canEdit && (adding === col.id ? (
                  <form className="quickadd" onSubmit={(e) => addTask(e, col.id)}>
                    <input autoFocus placeholder="What needs doing?" value={draft} onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => e.key === "Escape" && setAdding(null)} maxLength={200} />
                    <div>
                      <button className="primary small" disabled={!draft.trim()}>Add task</button>
                      <button type="button" className="ghost small" onClick={() => { setAdding(null); setDraft(""); }}>Done</button>
                    </div>
                  </form>
                ) : (
                  <button className="add" onClick={() => { setAdding(col.id); setDraft(""); }}>+ Add task</button>
                ))}
              </section>
            );
          })}
        </div>
      </section>

      {showActivity && <ActivityPanel projectId={projectId} version={version} onClose={() => setShowActivity(false)} />}

      {selected && (
        <TaskDrawer
          key={selected.id}
          task={selected}
          projectKey={project.key}
          columns={project.columns}
          members={members}
          canEdit={canEdit}
          onClose={() => setSelectedId(null)}
          onSave={async (body) => { await run(() => patch(`/tasks/${selected.id}`, body)); toast("Task saved"); }}
          onMove={(columnId) => run(() => post(`/tasks/${selected.id}/move`, { columnId, beforeId: null }))}
          onDelete={async () => { await run(() => del(`/tasks/${selected.id}`)); setSelectedId(null); }}
        />
      )}
    </div>
  );
}
