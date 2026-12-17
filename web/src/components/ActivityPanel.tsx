import { useEffect, useState } from "react";
import { ActivityItem, api } from "../lib/api";
import { timeAgo } from "../lib/util";

function describe(a: ActivityItem): string {
  const t = a.payload.title ? `“${a.payload.title}”` : "a task";
  switch (a.type) {
    case "task.created": return `created ${t}`;
    case "task.moved": return `moved ${t} from ${a.payload.from ?? "a column"} to ${a.payload.to ?? "another column"}`;
    case "task.deleted": return `deleted ${t}`;
    default: return `updated ${t}`;
  }
}

export default function ActivityPanel({ projectId, version, onClose }: { projectId: string; version: number; onClose: () => void }) {
  const [items, setItems] = useState<ActivityItem[] | null>(null);

  useEffect(() => {
    api<ActivityItem[]>(`/projects/${projectId}/activity`).then(setItems).catch(() => setItems([]));
  }, [projectId, version]);

  return (
    <aside className="activity" aria-label="Activity">
      <header>
        <h2>Activity</h2>
        <button className="ghost" onClick={onClose} aria-label="Close activity">Close</button>
      </header>
      {items === null && <p className="muted">Loading…</p>}
      {items?.length === 0 && <p className="muted">Changes to this board will show up here.</p>}
      <ul>
        {items?.map((a) => (
          <li key={a.id}>
            <p><b>{a.actor.name}</b> {describe(a)}</p>
            <small>{timeAgo(a.createdAt)}</small>
          </li>
        ))}
      </ul>
    </aside>
  );
}
