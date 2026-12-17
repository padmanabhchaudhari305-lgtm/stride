import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { NavLink, Outlet, useMatch, useNavigate } from "react-router-dom";
import { api, DEMO, post, ProjectSummary } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useTheme } from "../lib/theme";
import { useToast } from "../lib/toast";
import Avatar from "../components/Avatar";
import CommandPalette, { Command } from "../components/CommandPalette";

export interface LayoutContext {
  projects: ProjectSummary[];
  loaded: boolean;
  openNewProject: () => void;
}

const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

export default function AppLayout() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();
  const active = useMatch("/app/:projectId")?.params.projectId;

  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [creating, setCreating] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [keyTouched, setKeyTouched] = useState(false);

  const reload = useCallback(async () => {
    try {
      setProjects(await api<ProjectSummary[]>("/projects"));
    } catch (e) {
      toast((e as Error).message);
    }
    setLoaded(true);
  }, [toast]);

  useEffect(() => { reload(); }, [reload]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function onName(v: string) {
    setName(v);
    if (!keyTouched) setKey(v.split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 4).toUpperCase());
  }

  async function createProject(e: FormEvent) {
    e.preventDefault();
    try {
      const p = await post<ProjectSummary>("/projects", { name, key });
      await reload();
      setCreating(false);
      setName(""); setKey(""); setKeyTouched(false);
      navigate(`/app/${p.id}`);
    } catch (err) {
      toast((err as Error).message);
    }
  }

  const commands = useMemo<Command[]>(() => [
    ...projects.map((p) => ({ id: p.id, label: `Open ${p.name}`, hint: p.key, run: () => navigate(`/app/${p.id}`) })),
    { id: "new", label: "Create a project", run: () => setCreating(true) },
    { id: "theme", label: theme === "dark" ? "Switch to light mode" : "Switch to dark mode", run: toggle },
    { id: "out", label: "Sign out", run: () => { logout(); navigate("/"); } },
  ], [projects, theme, toggle, navigate, logout]);

  const ctx: LayoutContext = { projects, loaded, openNewProject: () => setCreating(true) };

  return (
    <div className="shell">
      <aside className="sidebar">
        <NavLink to="/app" end className="brand">Stride</NavLink>

        <button className="search" onClick={() => setPaletteOpen(true)}>
          Search or jump to… <kbd>{isMac ? "⌘" : "Ctrl"} K</kbd>
        </button>

        <nav aria-label="Projects">
          <h3>Projects</h3>
          {projects.map((p) => (
            <NavLink key={p.id} to={`/app/${p.id}`} className={p.id === active ? "nav active" : "nav"}>
              <b>{p.key}</b> {p.name}
            </NavLink>
          ))}
          {creating ? (
            <form className="newproject" onSubmit={createProject}>
              <input autoFocus placeholder="Project name" value={name} onChange={(e) => onName(e.target.value)} required />
              <input placeholder="Key (2-5 letters)" value={key} maxLength={5} minLength={2}
                onChange={(e) => { setKey(e.target.value.toUpperCase()); setKeyTouched(true); }} required />
              <div>
                <button className="primary small">Create</button>
                <button type="button" className="ghost small" onClick={() => setCreating(false)}>Cancel</button>
              </div>
            </form>
          ) : (
            <button className="nav" onClick={() => setCreating(true)}>+ New project</button>
          )}
        </nav>

        <div className="side-foot">
          {DEMO && <p className="fine">Demo mode: data stays in this browser. Open a second tab to see live sync.</p>}
          <div className="me"><Avatar name={user?.name ?? "?"} size={28} /><span>{user?.name}</span></div>
          <button className="nav" onClick={toggle}>{theme === "dark" ? "Light mode" : "Dark mode"}</button>
          <button className="nav" onClick={() => { logout(); navigate("/"); }}>Sign out</button>
        </div>
      </aside>

      <main><Outlet context={ctx} /></main>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} commands={commands} />
    </div>
  );
}
