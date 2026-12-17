import { FormEvent, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { DEMO } from "../lib/api";
import { useAuth } from "../lib/auth";

export default function AuthPage({ mode }: { mode: "login" | "register" }) {
  const { user, login, register, startDemo } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/app" replace />;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
      navigate("/app");
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    run(() => (mode === "login" ? login(form.email, form.password) : register(form.name, form.email, form.password)));
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <main className="auth-wrap">
      <form className="auth" onSubmit={submit}>
        <Link to="/" className="brand">Stride</Link>
        <h1>{mode === "login" ? "Sign in to your boards" : "Create your account"}</h1>

        {mode === "register" && (
          <label>Name<input value={form.name} onChange={set("name")} autoComplete="name" required /></label>
        )}
        <label>Email<input type="email" value={form.email} onChange={set("email")} autoComplete="email" required /></label>
        <label>
          Password
          <input
            type="password"
            value={form.password}
            onChange={set("password")}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            minLength={8}
            required
          />
        </label>
        {mode === "register" && <p className="fine">Use at least 8 characters.</p>}
        {error && <p className="error" role="alert">{error}</p>}

        <button className="primary big" disabled={busy}>{mode === "login" ? "Sign in" : "Create account"}</button>
        {DEMO && <button type="button" className="ghost big" disabled={busy} onClick={() => run(startDemo)}>Use the demo account</button>}

        <p className="fine">
          {mode === "login" ? <>New here? <Link to="/register">Create an account</Link></> : <>Already have an account? <Link to="/login">Sign in</Link></>}
        </p>
      </form>
    </main>
  );
}
