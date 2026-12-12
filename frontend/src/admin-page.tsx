import { useState, type FormEvent } from "react";
import { api, errorMessage, type EventRecord } from "./api.js";
import { money, when } from "./format.js";
import { useSession } from "./session.js";
import { Dialog, Empty, Feedback } from "./ui.js";
import { useData } from "./use-data.js";

type Action = { kind: "create" } | { kind: "edit" | "seats" | "delete"; event: EventRecord };

function localDateTime(value: string) {
  const time = new Date(value);
  return new Date(time.getTime() - time.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function AdminDialog({ action, close, saved }: { action: Action; close(): void; saved(message: string): void }) {
  const { token } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const event = action.kind === "create" ? null : action.event;
  const initialDate = event ? localDateTime(event.dateTime) : "";
  const title = { create: "Create event", edit: "Edit event", seats: "Add seats", delete: "Delete event?" }[action.kind];

  async function submit(submission: FormEvent<HTMLFormElement>) {
    submission.preventDefault();
    const form = new FormData(submission.currentTarget);
    const path = event ? `/events/${event.id}` : "/events";
    setBusy(true);
    setError("");
    try {
      if (action.kind === "delete") {
        await api(path, { method: "DELETE", token });
        saved("Event deleted.");
      } else if (action.kind === "seats") {
        await api(path + "/add-seats", { method: "POST", token, body: { seats: Number(form.get("seats")) } });
        saved("Seats added.");
      } else {
        const value = String(form.get("dateTime"));
        const body = {
          eventCode: form.get("eventCode"),
          name: form.get("name"),
          venue: form.get("venue"),
          category: form.get("category"),
          ticketPrice: form.get("ticketPrice"),
          ...(value === initialDate ? {} : { dateTime: new Date(value).toISOString() }),
          ...(event ? {} : { totalSeats: Number(form.get("totalSeats")) }),
        };
        await api(path, { method: event ? "PUT" : "POST", token, body });
        saved(event ? "Event updated." : "Event created.");
      }
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title={title} busy={busy} close={close}>
      <Feedback>{error}</Feedback>
      <form onSubmit={submit}>
        {action.kind === "delete" ? <p>Delete <strong>{event!.name}</strong>? Events with any booking history are retained.</p> :
          action.kind === "seats" ? <>
            <p>{event!.name} currently has {event!.availableSeats} of {event!.totalSeats} seats available.</p>
            <label>Seats to add<input type="number" name="seats" min={1} max={1_000_000 - event!.totalSeats} required /></label>
          </> : <div className="editor-grid">
            <label>Event name<input name="name" defaultValue={event?.name} maxLength={160} required /></label>
            <label>Event code<input name="eventCode" defaultValue={event?.eventCode} minLength={2} maxLength={50} pattern={"[a-zA-Z0-9_\\-]+"} required /></label>
            <label>Venue<input name="venue" defaultValue={event?.venue} maxLength={160} required /></label>
            <label>Category<input name="category" defaultValue={event?.category} maxLength={80} required /></label>
            <label>Local date and time<input type="datetime-local" name="dateTime" defaultValue={initialDate} required /></label>
            <label>Ticket price (₹)<input type="number" name="ticketPrice" defaultValue={event?.ticketPrice} min="0" max="9999999999.99" step="0.01" required /></label>
            {!event && <label>Initial capacity<input type="number" name="totalSeats" min="1" max="1000000" step="1" required /></label>}
          </div>}
        <div className="actions">
          <button className="secondary" type="button" disabled={busy} onClick={close}>Close</button>
          <button className={action.kind === "delete" ? "danger" : "primary"} disabled={busy}>
            {busy ? "Saving…" : { create: "Create event", edit: "Save changes", seats: "Add seats", delete: "Delete event" }[action.kind]}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export function AdminPage() {
  const { data, error, loading, refresh } = useData<{ events: EventRecord[] }>("/events?scope=all");
  const [action, setAction] = useState<Action | null>(null);
  const [notice, setNotice] = useState("");

  return (
    <main className="container">
      <header className="page-heading with-action">
        <div><h1>Manage events</h1><p className="muted">Create events, edit details and manage seat capacity.</p></div>
        <button className="primary" onClick={() => setAction({ kind: "create" })}>Create event</button>
      </header>
      <Feedback kind="success">{notice}</Feedback>
      <Feedback>{error}</Feedback>
      {loading ? <p role="status">Loading events…</p> : error ? <button className="secondary" onClick={refresh}>Retry</button> :
        !data?.events.length ? <Empty title="No events to manage" /> :
        <div className="admin-list">{data.events.map((event) => (
          <article className="admin-item" key={event.id}>
            <div><p className="admin-code">{event.eventCode}</p><h2>{event.name}</h2><p className="muted">{event.venue} · {when(event.dateTime)}</p></div>
            <div className="admin-inventory"><strong>{event.availableSeats} / {event.totalSeats}</strong><small className="muted">Available · {money(event.ticketPrice)}</small></div>
            <div className="actions">
              <button className="secondary" onClick={() => setAction({ kind: "edit", event })}>Edit</button>
              <button className="secondary" disabled={event.totalSeats >= 1_000_000} onClick={() => setAction({ kind: "seats", event })}>Add seats</button>
              <button className="text-danger" onClick={() => setAction({ kind: "delete", event })}>Delete</button>
            </div>
          </article>
        ))}</div>}
      {action && <AdminDialog action={action} close={() => setAction(null)}
        saved={(message) => { setAction(null); setNotice(message); refresh(); }} />}
    </main>
  );
}
