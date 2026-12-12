import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { api, errorMessage } from "./api.js";
import { useSession } from "./session.js";
import { Feedback } from "./ui.js";

export function AuthPage({ register = false }: { register?: boolean }) {
  const session = useSession();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (session.user) return <Navigate to="/events" replace />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    setBusy(true);
    setError("");
    try {
      if (register) {
        await api("/auth/register", { method: "POST", body: { name: form.get("name"), email, password } });
        navigate("/login?registered=1", { replace: true });
      } else {
        await session.login(email, password);
        navigate("/events", { replace: true });
      }
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  const registered = !register && new URLSearchParams(location.search).has("registered");

  return (
    <main className="auth-layout">
      <div className="auth-art">
        <span className="auth-mark" aria-hidden="true">↗</span>
      </div>
      <section className="auth-form" aria-labelledby="auth-heading">
        <h1 id="auth-heading">{register ? "Create an account" : "Sign in"}</h1>
        <p className="muted">{register ? "Save your spot at the events you love." : "Find events and manage your bookings."}</p>
        <Feedback kind="success">{registered ? "Account created. You can sign in now." : session.notice}</Feedback>
        <Feedback>{error}</Feedback>
        <form onSubmit={submit}>
          {register && <label>Name<input name="name" required maxLength={100} autoComplete="name" /></label>}
          <label>Email<input type="email" name="email" required autoComplete="email" maxLength={254} /></label>
          <label>Password<input type="password" name="password" required minLength={8} autoComplete={register ? "new-password" : "current-password"} /></label>
          <button className="primary" disabled={busy}>{busy ? "Please wait…" : register ? "Create account" : "Sign in"}</button>
        </form>
        <p className="muted">{register ? "Already have an account?" : "New to TicketBooking?"}{" "}
          <Link to={register ? "/login" : "/register"}>{register ? "Sign in" : "Create an account"}</Link>
        </p>
      </section>
    </main>
  );
}
