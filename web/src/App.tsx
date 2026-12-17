import { ReactNode } from "react";
import { Navigate, Route, Routes, useOutletContext } from "react-router-dom";
import { useAuth } from "./lib/auth";
import AppLayout, { LayoutContext } from "./pages/AppLayout";
import AuthPage from "./pages/AuthPage";
import BoardPage from "./pages/BoardPage";
import Landing from "./pages/Landing";

function RequireAuth({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  return user ? <>{children}</> : <Navigate to="/login" replace />;
}

function Home() {
  const { projects, loaded, openNewProject } = useOutletContext<LayoutContext>();
  if (!loaded) return <p className="empty">Loading…</p>;
  return (
    <div className="empty-state">
      <h1>{projects.length ? "Pick a project" : "Start your first project"}</h1>
      <p className="muted">
        {projects.length ? "Choose a project from the sidebar, or press Ctrl or ⌘ plus K to jump to one." : "Projects hold your board, your team and your activity."}
      </p>
      <button className="primary big" onClick={openNewProject}>Create a project</button>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route path="/app" element={<RequireAuth><AppLayout /></RequireAuth>}>
        <Route index element={<Home />} />
        <Route path=":projectId" element={<BoardPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
