import { useState } from "react";
import { Link } from "react-router";
import { api, errorMessage, type Booking } from "./api.js";
import { cancellable, money, when } from "./format.js";
import { useSession } from "./session.js";
import { Dialog, Empty, Feedback } from "./ui.js";
import { useData, useNow } from "./use-data.js";

export function BookingsPage() {
  const { token } = useSession();
  const { data, error, loading, refresh } = useData<{ bookings: Booking[] }>("/bookings/me");
  const [selected, setSelected] = useState<Booking | null>(null);
  const [failure, setFailure] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const now = useNow();

  async function cancel(booking: Booking) {
    setBusy(true);
    setFailure("");
    try {
      await api(`/bookings/${booking.id}/cancel`, { token, method: "POST" });
      setSelected(null);
      setNotice("Booking cancelled. The tickets were returned to the event.");
      refresh();
    } catch (failure) {
      setFailure(errorMessage(failure));
      refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container">
      <header className="page-heading"><h1>My Bookings</h1><p className="muted">View your tickets and manage upcoming reservations.</p></header>
      <Feedback kind="success">{notice}</Feedback>
      <Feedback>{error}</Feedback>
      {loading ? <p role="status">Loading bookings…</p> : error ? <button className="secondary" onClick={refresh}>Retry</button> :
        !data?.bookings.length ? <Empty title="You have no bookings"><Link to="/events">Explore events</Link></Empty> :
        <div className="booking-list">{data.bookings.map((booking) => (
          <article className="booking-item" key={booking.id}>
            <div>
              <p className={`status ${booking.status.toLowerCase()}`}>{booking.status === "CONFIRMED" ? "Confirmed" : "Cancelled"}</p>
              <h2>{booking.event.name}</h2>
              <p>{booking.event.venue} · {when(booking.event.dateTime)}</p>
              <small className="muted">Booked {when(booking.bookedAt)}</small>
            </div>
            <div className="booking-meta">
              <strong>{money(booking.totalPrice)}</strong>
              <span>{booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"}</span>
              {cancellable(booking, now) && <button className="secondary" onClick={() => { setFailure(""); setSelected(booking); }}>Cancel booking</button>}
            </div>
          </article>
        ))}</div>}
      {selected && <Dialog title="Cancel booking?" busy={busy} close={() => setSelected(null)}>
        <p>Cancel {selected.tickets} {selected.tickets === 1 ? "ticket" : "tickets"} for <strong>{selected.event.name}</strong>?</p>
        <Feedback>{failure}</Feedback>
        <div className="actions">
          <button className="secondary" disabled={busy} onClick={() => setSelected(null)}>Keep booking</button>
          <button className="danger" disabled={busy || !cancellable(selected, now)} onClick={() => void cancel(selected)}>{busy ? "Cancelling…" : "Confirm cancellation"}</button>
        </div>
      </Dialog>}
    </main>
  );
}
