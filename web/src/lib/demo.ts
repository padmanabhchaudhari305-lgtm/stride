/**
 * Browser-only backend used when VITE_API_URL is empty.
 * It mirrors the real API's routes, rules (roles, WIP limits) and data shapes,
 * so the UI behaves identically in demo and production.
 */
import type { ActivityItem, Member, Priority, Project, ProjectSummary, Role, Task, User } from "./api";
import { rankBetween } from "./rank";
import { getToken } from "./session";

interface DUser extends User { password: string }
interface DProject { id: string; name: string; key: string; taskSeq: number }
interface DMember { userId: string; projectId: string; role: Role }
interface DColumn { id: string; projectId: string; name: string; rank: number; wipLimit: number | null }
interface DTask {
  id: string; projectId: string; columnId: string; number: number; title: string; body: string;
  priority: Priority; points: number | null; dueDate: string | null; rank: number; assigneeId: string | null;
}
interface DActivity {
  id: string; projectId: string; actorId: string; type: string; payload: ActivityItem["payload"]; createdAt: string;
}
interface DB {
  users: DUser[]; projects: DProject[]; members: DMember[]; columns: DColumn[]; tasks: DTask[]; activity: DActivity[];
}

const KEY = "stride.demo.db";
const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("stride") : null;
const id = () => crypto.randomUUID();
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as DB;
  } catch { /* fall through to an empty database */ }
  return { users: [], projects: [], members: [], columns: [], tasks: [], activity: [] };
}
const save = (db: DB) => localStorage.setItem(KEY, JSON.stringify(db));

function ensureTeammate(db: DB, name: string, email: string): DUser {
  let u = db.users.find((x) => x.email === email);
  if (!u) {
    u = { id: id(), name, email, password: id() };
    db.users.push(u);
  }
  return u;
}

function seedProject(db: DB, owner: DUser) {
  const maya = ensureTeammate(db, "Maya Chen", "maya@stride.app");
  const dev = ensureTeammate(db, "Dev Patel", "dev@stride.app");
  const project: DProject = { id: id(), name: "Website relaunch", key: "WEB", taskSeq: 0 };
  db.projects.push(project);
  db.members.push(
    { userId: owner.id, projectId: project.id, role: "OWNER" },
    { userId: maya.id, projectId: project.id, role: "MEMBER" },
    { userId: dev.id, projectId: project.id, role: "MEMBER" }
  );
  const names = ["Backlog", "In progress", "Review", "Done"];
  const cols = names.map((name, i) => ({
    id: id(), projectId: project.id, name, rank: (i + 1) * 1024, wipLimit: name === "In progress" ? 3 : null,
  }));
  db.columns.push(...cols);
  const seed: [number, string, Priority, number | null, string | null, number][] = [
    [0, "Write launch announcement", "MEDIUM", 2, null, 0],
    [0, "Audit image sizes for mobile", "LOW", 3, null, 1],
    [0, "Set up redirects from the old site", "HIGH", 5, owner.id, 2],
    [1, "Redesign pricing page", "URGENT", 8, maya.id, 0],
    [1, "Fix broken newsletter signup", "HIGH", 2, dev.id, 1],
    [2, "Accessibility pass on navigation", "MEDIUM", 3, maya.id, 0],
    [3, "Migrate blog posts", "MEDIUM", 5, dev.id, 0],
    [3, "Choose analytics tool", "LOW", 1, owner.id, 1],
  ];
  for (const [c, title, priority, points, assigneeId, order] of seed) {
    project.taskSeq += 1;
    db.tasks.push({
      id: id(), projectId: project.id, columnId: cols[c].id, number: project.taskSeq, title, body: "",
      priority, points, dueDate: null, rank: (order + 1) * 1024, assigneeId,
    });
  }
}

export async function demoApi<T>(path: string, init: RequestInit): Promise<T> {
  await delay(40);
  const method = (init.method ?? "GET").toUpperCase();
  const body = init.body ? JSON.parse(init.body as string) : {};
  const pathname = path.split("?")[0];
  const db = load();
  const me = db.users.find((u) => u.id === getToken());

  const requireMe = (): DUser => {
    if (!me) throw new Error("Not signed in");
    return me;
  };
  const access = (projectId: string, write = false): DMember => {
    const m = db.members.find((x) => x.projectId === projectId && x.userId === requireMe().id);
    if (!m || (write && m.role === "VIEWER")) throw new Error("Not found");
    return m;
  };
  const log = (projectId: string, type: string, payload: ActivityItem["payload"]) => {
    db.activity.push({ id: id(), projectId, actorId: requireMe().id, type, payload, createdAt: new Date().toISOString() });
  };
  const done = <R,>(result: R, projectId?: string): R => {
    save(db);
    if (projectId) channel?.postMessage({ projectId });
    return result;
  };
  const view = (t: DTask): Task => {
    const a = t.assigneeId ? db.users.find((u) => u.id === t.assigneeId) : null;
    return { ...t, assignee: a ? { id: a.id, name: a.name } : null };
  };
  const publicUser = (u: DUser): User => ({ id: u.id, name: u.name, email: u.email });

  let m: RegExpMatchArray | null;

  // ---- auth ----
  if (method === "POST" && pathname === "/auth/register") {
    const { name, email, password } = body as { name: string; email: string; password: string };
    if (!name?.trim() || !/^\S+@\S+\.\S+$/.test(email ?? "") || (password ?? "").length < 8)
      throw new Error("Enter a name, a valid email and a password of 8+ characters");
    if (db.users.some((u) => u.email === email.toLowerCase())) throw new Error("Email already registered");
    const user: DUser = { id: id(), name: name.trim(), email: email.toLowerCase(), password };
    db.users.push(user);
    seedProject(db, user);
    return done({ token: user.id, user: publicUser(user) } as T);
  }
  if (method === "POST" && pathname === "/auth/login") {
    const user = db.users.find((u) => u.email === String(body.email).toLowerCase());
    if (!user || user.password !== body.password) throw new Error("Wrong email or password");
    return { token: user.id, user: publicUser(user) } as T;
  }

  // ---- projects ----
  if (method === "GET" && pathname === "/projects") {
    const mine = db.members.filter((x) => x.userId === requireMe().id).map((x) => x.projectId);
    return db.projects.filter((p) => mine.includes(p.id)).reverse()
      .map(({ id: pid, name, key }): ProjectSummary => ({ id: pid, name, key })) as T;
  }
  if (method === "POST" && pathname === "/projects") {
    const user = requireMe();
    if (!body.name?.trim() || String(body.key ?? "").length < 2 || String(body.key).length > 5)
      throw new Error("Name and a 2-5 letter key are required");
    const project: DProject = { id: id(), name: body.name.trim(), key: String(body.key).toUpperCase(), taskSeq: 0 };
    db.projects.push(project);
    db.members.push({ userId: user.id, projectId: project.id, role: "OWNER" });
    ["Backlog", "In progress", "Review", "Done"].forEach((name, i) =>
      db.columns.push({ id: id(), projectId: project.id, name, rank: (i + 1) * 1024, wipLimit: name === "In progress" ? 5 : null })
    );
    return done({ id: project.id, name: project.name, key: project.key } as T);
  }
  if (method === "GET" && (m = pathname.match(/^\/projects\/([^/]+)$/))) {
    access(m[1]);
    const p = db.projects.find((x) => x.id === m![1])!;
    const columns = db.columns.filter((c) => c.projectId === p.id).sort((a, b) => a.rank - b.rank)
      .map((c) => ({
        id: c.id, name: c.name, rank: c.rank, wipLimit: c.wipLimit,
        tasks: db.tasks.filter((t) => t.columnId === c.id).sort((a, b) => a.rank - b.rank).map(view),
      }));
    const result: Project = { id: p.id, name: p.name, key: p.key, columns };
    return result as T;
  }
  if (method === "GET" && (m = pathname.match(/^\/projects\/([^/]+)\/activity$/))) {
    access(m[1]);
    return db.activity.filter((a) => a.projectId === m![1]).reverse().slice(0, 50)
      .map((a) => ({ ...a, actor: { name: db.users.find((u) => u.id === a.actorId)?.name ?? "Someone" } })) as T;
  }
  if (method === "GET" && (m = pathname.match(/^\/projects\/([^/]+)\/members$/))) {
    access(m[1]);
    return db.members.filter((x) => x.projectId === m![1]).map((x): Member => ({
      userId: x.userId, role: x.role, user: publicUser(db.users.find((u) => u.id === x.userId)!),
    })) as T;
  }
  if (method === "POST" && (m = pathname.match(/^\/projects\/([^/]+)\/members$/))) {
    const mine = access(m[1]);
    if (mine.role !== "OWNER" && mine.role !== "ADMIN") throw new Error("Only owners and admins can invite people");
    const invitee = db.users.find((u) => u.email === String(body.email).toLowerCase());
    if (!invitee) throw new Error("No account uses that email yet");
    if (!db.members.some((x) => x.projectId === m![1] && x.userId === invitee.id))
      db.members.push({ userId: invitee.id, projectId: m[1], role: (body.role as Role) ?? "MEMBER" });
    return done({ ok: true } as T, m[1]);
  }

  // ---- tasks ----
  if (method === "POST" && (m = pathname.match(/^\/projects\/([^/]+)\/tasks$/))) {
    access(m[1], true);
    if (!body.title?.trim()) throw new Error("A title is required");
    const p = db.projects.find((x) => x.id === m![1])!;
    const col = db.columns.find((c) => c.id === body.columnId && c.projectId === p.id);
    if (!col) throw new Error("Column is not in this project");
    p.taskSeq += 1;
    const last = db.tasks.filter((t) => t.columnId === col.id).sort((a, b) => b.rank - a.rank)[0];
    const t: DTask = {
      id: id(), projectId: p.id, columnId: col.id, number: p.taskSeq, title: body.title.trim().slice(0, 200),
      body: "", priority: body.priority ?? "MEDIUM", points: null, dueDate: null,
      rank: rankBetween(last?.rank, null), assigneeId: null,
    };
    db.tasks.push(t);
    log(p.id, "task.created", { title: t.title });
    return done(view(t) as T, p.id);
  }
  if (method === "PATCH" && (m = pathname.match(/^\/tasks\/([^/]+)$/))) {
    const t = db.tasks.find((x) => x.id === m![1]);
    if (!t) throw new Error("Not found");
    access(t.projectId, true);
    const fields = ["title", "body", "priority", "points", "assigneeId", "dueDate"] as const;
    const changed: string[] = [];
    for (const f of fields) {
      if (f in body) {
        (t as unknown as Record<string, unknown>)[f] = body[f];
        changed.push(f);
      }
    }
    if (!t.title?.trim()) throw new Error("A title is required");
    log(t.projectId, "task.updated", { title: t.title, fields: changed });
    return done(view(t) as T, t.projectId);
  }
  if (method === "DELETE" && (m = pathname.match(/^\/tasks\/([^/]+)$/))) {
    const t = db.tasks.find((x) => x.id === m![1]);
    if (!t) throw new Error("Not found");
    access(t.projectId, true);
    db.tasks = db.tasks.filter((x) => x.id !== t.id);
    log(t.projectId, "task.deleted", { title: t.title });
    return done({ ok: true } as T, t.projectId);
  }
  if (method === "POST" && (m = pathname.match(/^\/tasks\/([^/]+)\/move$/))) {
    const t = db.tasks.find((x) => x.id === m![1]);
    if (!t) throw new Error("Not found");
    access(t.projectId, true);
    const col = db.columns.find((c) => c.id === body.columnId && c.projectId === t.projectId);
    if (!col) throw new Error("Column is not in this project");
    const siblings = db.tasks.filter((x) => x.columnId === col.id && x.id !== t.id).sort((a, b) => a.rank - b.rank);
    if (col.wipLimit && t.columnId !== col.id && siblings.length >= col.wipLimit)
      throw new Error(`"${col.name}" is at its limit of ${col.wipLimit}`);
    const idx = body.beforeId ? siblings.findIndex((s) => s.id === body.beforeId) : -1;
    const rank = idx >= 0 ? rankBetween(siblings[idx - 1]?.rank, siblings[idx].rank) : rankBetween(siblings.at(-1)?.rank, null);
    const from = db.columns.find((c) => c.id === t.columnId)?.name;
    const moved = t.columnId !== col.id;
    t.columnId = col.id;
    t.rank = rank;
    if (moved) log(t.projectId, "task.moved", { title: t.title, from, to: col.name });
    return done(view(t) as T, t.projectId);
  }

  throw new Error("Not found");
}
