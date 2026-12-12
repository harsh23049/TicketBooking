import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Navigate, NavLink, Outlet, Route, Routes } from "react-router";
import { AdminPage } from "./admin-page.js";
import { AuthPage } from "./auth-page.js";
import { BookingsPage } from "./bookings-page.js";
import { EventsPage } from "./events-page.js";
import { SessionProvider, useSession } from "./session.js";
import { Feedback } from "./ui.js";
import "./styles.css";

function Layout() {
  const { user, logout } = useSession();
  return (
    <>
      <header className="site-header">
        <div className="nav-inner">
          <Link className="brand" to="/"><span aria-hidden="true">↗</span>TicketBooking</Link>
          {user && <nav aria-label="Main navigation">
            <NavLink to="/events">Explore</NavLink>
            <NavLink to="/bookings">My Bookings</NavLink>
            {user.role === "ADMIN" && <NavLink to="/admin">Manage events</NavLink>}
          </nav>}
          {user && <button className="secondary sign-out" onClick={logout}>Sign out</button>}
        </div>
      </header>
      <Outlet />
    </>
  );
}

function RequireSession({ admin = false }: { admin?: boolean }) {
  const session = useSession();
  if (session.loading) return <main className="container"><p role="status">Checking your session…</p></main>;
  if (session.error) return <main className="container">
    <Feedback>{session.error}</Feedback><button className="secondary" onClick={() => window.location.reload()}>Retry</button>
    <button className="secondary" onClick={session.logout}>Sign out</button>
  </main>;
  if (!session.user) return <Navigate to="/login" replace />;
  if (admin && session.user.role !== "ADMIN") return <main className="container">
    <h1>Administrator access required</h1><Link to="/events">Back to events</Link>
  </main>;
  return <Outlet />;
}

function App() {
  return (
    <SessionProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Navigate to="/events" replace />} />
          <Route path="/login" element={<AuthPage key="login" />} />
          <Route path="/register" element={<AuthPage key="register" register />} />
          <Route element={<RequireSession />}>
            <Route path="/events" element={<EventsPage />} />
            <Route path="/bookings" element={<BookingsPage />} />
          </Route>
          <Route element={<RequireSession admin />}>
            <Route path="/admin" element={<AdminPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/events" replace />} />
        </Route>
      </Routes>
    </SessionProvider>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>,
);
