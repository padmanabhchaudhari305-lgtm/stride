import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { DEMO } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useTheme } from "../lib/theme";

function MiniBoard() {
  return (
    <div className="mini" aria-hidden="true">
      <div className="mini-col">
        <h4>Backlog</h4>
        <div className="mini-card p-low"><small>WEB-2</small>Audit image sizes</div>
        <div className="mini-card p-med"><small>WEB-1</small>Write launch post</div>
      </div>
      <div className="mini-col">
        <h4>In progress <span>2 / 3</span></h4>
        <div className="mini-card p-urgent"><small>WEB-4</small>Redesign pricing page</div>
        <div className="mini-card p-high"><small>WEB-5</small>Fix newsletter signup</div>
      </div>
      <div className="mini-col">
        <h4>Done</h4>
        <div className="mini-card p-med"><small>WEB-7</small>Migrate blog posts</div>
        <div className="mini-card lifted p-high"><small>WEB-3</small>Set up redirects</div>
      </div>
    </div>
  );
}

const FEATURES = [
  ["Live by default", "Drag a card and every teammate's board updates at once. There is nothing to refresh and no conflicts to untangle."],
  ["Limits that hold", "Cap how much can sit in a column. Stride refuses the move that would overload it, on the server as well as in the interface."],
  ["The right access for each person", "Owners, admins, members and viewers can each see and change only what they should."],
  ["A record of every change", "Moves, edits and deletions are logged, so “who changed this, and when?” takes a few seconds to answer."],
  ["Fast from the keyboard", "Open the command palette to jump to any project or run an action without reaching for the mouse."],
];

export default function Landing() {
  const { user, startDemo } = useAuth();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/app" replace />;

  async function openDemo() {
    setBusy(true);
    await startDemo();
    navigate("/app");
  }

  return (
    <div className="landing">
      <nav className="topnav">
        <span className="brand">Stride</span>
        <div>
          <button className="ghost" onClick={toggle}>{theme === "dark" ? "Light mode" : "Dark mode"}</button>
          <Link className="ghost btn" to="/login">Sign in</Link>
        </div>
      </nav>

      <header className="hero">
        <div className="hero-copy">
          <h1>Project boards that move when your team does.</h1>
          <p>
            Stride keeps everyone on the same board in real time. Set limits on work in progress,
            give people the right access, and see exactly who changed what.
          </p>
          <div className="cta">
            {DEMO ? (
              <button className="primary big" onClick={openDemo} disabled={busy}>{busy ? "Opening…" : "Open the live demo"}</button>
            ) : (
              <Link className="primary big btn" to="/register">Create a free account</Link>
            )}
            <Link className="ghost big btn" to={DEMO ? "/register" : "/login"}>{DEMO ? "Create an account" : "Sign in"}</Link>
          </div>
          {DEMO && <p className="fine">No sign-up needed. Open the demo in two tabs to watch changes sync live.</p>}
        </div>
        <MiniBoard />
      </header>

      <section className="features">
        <h2>Built for teams that ship</h2>
        <dl>
          {FEATURES.map(([title, text]) => (
            <div key={title}>
              <dt>{title}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <footer className="foot">
        <span className="brand">Stride</span>
        <span>A portfolio project built with React, TypeScript, Node, PostgreSQL and Socket.IO.</span>
      </footer>
    </div>
  );
}
