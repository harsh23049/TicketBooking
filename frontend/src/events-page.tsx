import { useRef, useState, type FormEvent } from "react";
import { api, errorMessage, type EventRecord } from "./api.js";
import { bookable, dateBoundary, money, when } from "./format.js";
import { useSession } from "./session.js";
import { Dialog, Empty, Feedback } from "./ui.js";
import { useData, useNow } from "./use-data.js";

const eventArt: Record<string, string> = {
  music: "♪", film: "◉", workshop: "✳", comedy: "✦", theatre: "◒", sports: "◈",
};

function EventCard({ event, now, select }: { event: EventRecord; now: number; select(): void }) {
  const category = event.category.toLowerCase();
  const started = Date.parse(event.dateTime) <= now;
  return (
    <article className="event-card">
      <div className="event-art" data-category={category}>
        <span className="category">{event.category}</span>
        <span className="art-symbol" aria-hidden="true">{eventArt[category] ?? "✺"}</span>
      </div>
      <div className="event-content">
        <time dateTime={event.dateTime}>{when(event.dateTime)}</time>
        <h3>{event.name}</h3>
        <p className="muted">{event.venue}</p>
        <div className="event-footer">
          <div><strong>{money(event.ticketPrice)}</strong><small>{event.availableSeats} seats available</small></div>
          <button className="primary" disabled={!bookable(event, now)} onClick={select}>
            {started ? "Started" : event.availableSeats === 0 ? "Sold out" : "Book"}
          </button>
        </div>
      </div>
    </article>
  );
}

function EventFilters({ apply }: { apply(query: string): void }) {
  const formRef = useRef<HTMLFormElement>(null);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    for (const [key, raw] of fields) {
      const value = String(raw).trim();
      if (value) params.set(key, key === "dateFrom" || key === "dateTo" ? dateBoundary(value, key === "dateTo") : value);
    }
    apply(params.toString());
  }

  return (
    <form ref={formRef} className="filter-panel" onSubmit={submit} aria-label="Event filters">
      <div className="filter-fields">
        <label>Event name<input name="name" type="search" placeholder="Search events" maxLength={160} /></label>
        <label>Venue<input name="venue" type="search" placeholder="Search venues" maxLength={160} /></label>
        <label>Category<input name="category" placeholder="Any category" maxLength={80} /></label>
      </div>
      <div className="filter-bottom">
        <details>
          <summary>Date and price filters</summary>
          <div className="filter-fields ranges">
            <label>From date<input type="date" name="dateFrom" /></label>
            <label>To date<input type="date" name="dateTo" /></label>
            <label>Minimum price (₹)<input type="number" name="minPrice" min="0" step="0.01" placeholder="0" /></label>
            <label>Maximum price (₹)<input type="number" name="maxPrice" min="0" step="0.01" placeholder="Any" /></label>
          </div>
        </details>
        <div className="actions">
          <button className="secondary" type="button" onClick={() => { formRef.current?.reset(); apply(""); }}>Clear</button>
          <button className="primary">Apply filters</button>
        </div>
      </div>
    </form>
  );
}

function BookingDialog({
  event, now, close, refresh, booked,
}: { event: EventRecord; now: number; close(): void; refresh(): void; booked(): void }) {
  const { token } = useSession();
  const [quantity, setQuantity] = useState("1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const tickets = Number(quantity);
  const validQuantity = Number.isSafeInteger(tickets) && tickets >= 1 && tickets <= event.availableSeats;

  async function submit(value: FormEvent<HTMLFormElement>) {
    value.preventDefault();
    if (!validQuantity || !bookable(event)) return;
    setBusy(true);
    setError("");
    try {
      await api(`/events/${event.id}/book`, { token, method: "POST", body: { tickets } });
      booked();
    } catch (failure) {
      setError(errorMessage(failure));
      refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title="Confirm your booking" busy={busy} close={close}>
      <p className="dialog-event">{event.name}</p>
      <p className="muted">{event.venue} · {when(event.dateTime)}</p>
      <Feedback>{error}</Feedback>
      <form onSubmit={submit}>
        <label>Ticket quantity
          <input type="number" required min={1} max={Math.max(1, event.availableSeats)} step={1} value={quantity} onChange={(value) => setQuantity(value.target.value)} />
        </label>
        <p className="muted">{event.availableSeats} available</p>
        <div className="total-line"><span>Booking total</span><strong>{validQuantity ? money(event.ticketPrice, tickets) : "—"}</strong></div>
        <button className="primary" disabled={busy || !validQuantity || !bookable(event, now)}>{busy ? "Confirming…" : "Confirm booking"}</button>
      </form>
    </Dialog>
  );
}

export function EventsPage() {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<EventRecord | null>(null);
  const [notice, setNotice] = useState("");
  const { data, error, loading, refresh } = useData<{ events: EventRecord[] }>(query ? `/events/search?${query}` : "/events");
  const events = data?.events ?? [];
  const current = selected && (events.find(({ id }) => id === selected.id) ?? selected);
  const now = useNow();

  return (
    <main className="container">
      <section className="hero">
        <div><h1>Find your next event.</h1><p>Discover upcoming events and reserve your tickets in minutes.</p></div>
        <span aria-hidden="true">↗</span>
      </section>
      <EventFilters apply={setQuery} />
      <Feedback kind="success">{notice}</Feedback>
      <Feedback>{error}</Feedback>
      <section aria-labelledby="results-heading" aria-busy={loading}>
        <div className="section-title"><h2 id="results-heading">{query ? "Search results" : "Upcoming events"}</h2>
          {!loading && !error && <span className="muted">{events.length} {events.length === 1 ? "event" : "events"}</span>}
        </div>
        {loading ? <p className="muted" role="status">Loading events…</p> :
          error ? <button className="secondary" onClick={refresh}>Retry</button> :
          events.length === 0 ? <Empty title="No events found"><p>Try changing your filters or check back later.</p></Empty> :
          <div className="event-grid">{events.map((event) =>
            <EventCard key={event.id} event={event} now={now} select={() => { setSelected(event); setNotice(""); }} />)}</div>}
      </section>
      {current && <BookingDialog event={current} now={now} refresh={refresh} close={() => setSelected(null)}
        booked={() => { setSelected(null); setNotice("Booking confirmed. Your tickets are in My Bookings."); refresh(); }} />}
    </main>
  );
}
