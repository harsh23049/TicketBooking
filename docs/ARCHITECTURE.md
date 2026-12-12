# Architecture and invariants

## Runtime boundaries

The React SPA uses an explicit Fetch API client and tab-scoped session context. It reloads the profile from the API after a page refresh and clears local session state when the server rejects a bearer token. A cross-site script could access tab storage, so the app keeps a short token lifetime and avoids rendering raw HTML. The backend independently authenticates and authorizes all protected operations.

Express installs a configured CORS origin, JSON parsing, feature routers, a JSON 404, and centralized error handling. Routers validate with Zod and keep HTTP response formatting separate from service operations. Prisma uses the PostgreSQL adapter. Migrations are additive and the test configuration accepts only the local Compose test target.

## Identity

Registration normalizes email and uses a bcrypt hash at cost 12. The public route ignores a supplied role and the database defaults to USER. The service maps duplicate email to HTTP 409 using the database unique index. Login verifies the hash and signs an HS256 JWT with a two-hour expiry. The subject is the user ID. Middleware verifies signature, algorithm, expiry, and subject, then reloads the user and role. An administrator is provisioned using a separate script and local environment values.

## Events

Event codes are uppercase after trimming and use letters, digits, underscores, and hyphens. Categories are nonempty user-entered labels. The search category filter matches case-insensitively, while name and venue are case-insensitive literal substrings. Filters are combined with AND. Date and price bounds are inclusive. Public-facing results are additionally restricted to still-upcoming events and ordered by date, then ID.

Prices are exact nonnegative decimals. Free events are allowed. Creating or explicitly changing an event date requires a future timestamp. A regular update cannot write inventory fields. Initial total seats equal available seats, and add-seats increments both with a capacity guard. SQL checks availability bounds and capacity. A foreign key with restrictive deletion protects events with any booking history, including cancelled bookings. Timestamps are stored as millisecond-precision PostgreSQL timestamptz and sent as ISO timestamps. The UI displays the browser's local time.

## Atomic booking

Within a transaction, the service locks the event row with `SELECT … FOR UPDATE`, then executes a guarded decrement using `clock_timestamp()` and available seats. Taking the row lock first makes the time predicate run after competing updates release the lock. The update returns the applied price and booking time. A decimal multiplication produces the historical total and the service inserts the booking in the same transaction. Any failure rolls back the decrement. The lock serializes bookings with each other and with price, schedule, capacity, and deletion writes on the same event. The database's foreign key preserves a committed booking if a delete waits on its event.

## Atomic cancellation

Cancellation checks booking ownership and locks the event row before writing. With the event locked, SQL guards the transition by owner, CONFIRMED status, and database wall-clock time. Exactly one successful transition returns the original ticket quantity. Restoration uses that quantity in the same transaction. An inventory constraint failure rolls back the status transition. Booking and cancellation take the event lock before inventory mutations, so operations agree on lock order. Booking history stores the original total independently of any subsequent event price edits.

## Testing

HTTP tests exercise Express with Supertest. Real PostgreSQL tests use isolated credentials and clean only scoped fixtures. Concurrency tests send competing HTTP requests and inspect persisted state, including forced insert and restoration failures. Playwright launches both applications with scoped fixtures on the same isolated test service, never on the development database.
