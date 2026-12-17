import { demoApi } from "./demo";
import { clearSession, getToken } from "./session";

/** Empty VITE_API_URL means demo mode: everything runs in the browser. */
export const API_URL: string = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");
export const DEMO = API_URL === "";

export type Priority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";
export type Role = "OWNER" | "ADMIN" | "MEMBER" | "VIEWER";

export interface User { id: string; name: string; email: string }
export interface AuthResult { token: string; user: User }

export interface Task {
  id: string;
  number: number;
  title: string;
  body: string;
  priority: Priority;
  points: number | null;
  dueDate: string | null;
  rank: number;
  columnId: string;
  projectId: string;
  assigneeId: string | null;
  assignee?: { id: string; name: string } | null;
}
export interface Column { id: string; name: string; rank: number; wipLimit: number | null; tasks: Task[] }
export interface ProjectSummary { id: string; name: string; key: string }
export interface Project extends ProjectSummary { columns: Column[] }
export interface Member { userId: string; role: Role; user: User }
export interface ActivityItem {
  id: string;
  type: string;
  payload: { title?: string; from?: string; to?: string; fields?: string[] };
  createdAt: string;
  actor: { name: string };
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (DEMO) return demoApi<T>(path, init);

  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${getToken() ?? ""}`,
        ...init.headers,
      },
    });
  } catch {
    throw new Error("Can't reach the server. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !path.startsWith("/auth")) {
    clearSession();
    window.location.href = "/login";
  }
  if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : "Something went wrong");
  return data as T;
}

export const post = <T>(path: string, body: unknown) =>
  api<T>(path, { method: "POST", body: JSON.stringify(body) });
export const patch = <T>(path: string, body: unknown) =>
  api<T>(path, { method: "PATCH", body: JSON.stringify(body) });
export const del = <T>(path: string) => api<T>(path, { method: "DELETE" });
