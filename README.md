# TicketBooking

An event ticket booking SPA built for the Incubyte TDD Kata. Customers can filter upcoming events, reserve tickets, review their bookings, and cancel eligible reservations. Administrators can create and edit events, add seats, and delete events without booking history. Totals are displayed in INR and booking confirmation records a reservation.

[Requirements](docs/REQUIREMENTS.md) · [Engineering decisions](docs/ARCHITECTURE.md) · [Test report](docs/TEST_REPORT.md) · [Progress](docs/PROGRESS.md) · [AI history status](prompts/README.md)

## Architecture

```mermaid
flowchart LR
  SPA["React and Tailwind SPA"] -->|REST and bearer JWT| API["Express on Node.js"]
  API --> Routes["Auth, events, and booking modules"]
  Routes --> Services["Validation, authorization, and services"]
  Services --> Prisma["Prisma and PostgreSQL driver"]
  Prisma --> Database[("PostgreSQL")]
```

- `backend/src/modules/` contains auth, event, and booking handlers and service logic. `backend/prisma/` holds the schema and migrations. `backend/tests/` contains HTTP and PostgreSQL integration tests.
- `frontend/src/` contains the React routes, session context, forms, and API client. `frontend/e2e/` exercises both roles in a real browser.
- `compose.yaml` provisions separate development and test PostgreSQL services. `docs/` contains implementation decisions and verification evidence.

A user can hold many bookings. Each booking belongs to exactly one user and one event. The database rejects duplicate normalized emails and event codes, enforces inventory bounds and nonnegative prices, and restricts deletion of rows referenced by booking history. The application stores event prices and historical booking totals as exact decimals.

## Local setup

Prerequisites are **Node.js 24**, npm, Docker with Compose, and free host ports `5433`, `5434`, `3000`, and `5173`.

From the repository root:

```sh
nvm use # If you use nvm. Otherwise, select Node 24 with your Node manager.
docker compose up -d --wait
cd backend
cp .env.example .env
```

Set `JWT_SECRET` in `backend/.env` to a fresh random value of at least 32 bytes. Generate one with `openssl rand -hex 32` and keep the output in your local environment file. The dev and test database URLs already match Compose.

| Setting | Purpose |
| --- | --- |
| `DATABASE_URL` | Development connection on loopback port 5434 |
| `TEST_DATABASE_URL` | Isolated local test connection on loopback port 5433 |
| `JWT_SECRET` | Required for token signing and verification |
| `PORT` | HTTP API port, default 3000 |
| `FRONTEND_ORIGIN` | Exact allowed browser origin, default `http://localhost:5173` |
| `VITE_API_URL` | Frontend API base, default `http://localhost:3000/api` |

From `backend/`:

```sh
npm ci
npm run db:migrate
npm run db:migrate:test
npm run db:generate
npm run db:seed
npm run dev
```

The demo seed creates six upcoming events on first run. Repeated runs preserve existing events and their seat counts. Test data is ephemeral. Apply the test migrations after restarting the test container.

### Create an administrator

Set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in the ignored `backend/.env` or supply them as runtime environment variables. From `backend/`, run `npm run admin:create` and remove the provisioning password from the environment afterward. The script creates a new admin with a bcrypt hash and refuses to overwrite or promote an existing account. Public signup always creates a regular user.

### Start the frontend

In a second terminal from `frontend/`:

```sh
npm ci
npm run dev
```

Open **http://localhost:5173**. Use the exact origin shown above or update `FRONTEND_ORIGIN` to match the URL in your browser. The liveness endpoint is `GET http://localhost:3000/api/health`.

## Production database

See [Neon production setup](docs/PRODUCTION_DATABASE.md) for the separate environment file, offline preflight, guarded migration command, and pooled API startup.

## API

All event and booking routes require `Authorization: Bearer <token>`. Dates use ISO 8601 with an offset. Prices are serialized as decimal strings. Error responses have an `error` string.

| Method and path | Access | Request or purpose |
| --- | --- | --- |
| POST `/api/auth/register` | Public | `name`, `email`, `password`. Returns `user`. |
| POST `/api/auth/login` | Public | `email`, `password`. Returns `user` and `token`. |
| GET `/api/auth/me` | Signed in | Return the current public user profile. |
| POST `/api/events` | Admin | `eventCode`, `name`, `venue`, `category`, `dateTime`, `ticketPrice`, `totalSeats`. |
| GET `/api/events` | Signed in | Upcoming events. Admins can pass `scope=all` for management. |
| GET `/api/events/search` | Signed in | Combine `name`, `venue`, `category`, `dateFrom`, `dateTo`, `minPrice`, and `maxPrice`. |
| PUT `/api/events/:id` | Admin | Update one or more metadata fields from event creation. |
| DELETE `/api/events/:id` | Admin | Delete an event with no bookings. |
| POST `/api/events/:id/add-seats` | Admin | `{ "seats": 5 }` increases capacity and availability together. |
| POST `/api/events/:id/book` | Signed in | `{ "tickets": 2 }` reserves seats and returns the booking. |
| GET `/api/bookings/me` | Signed in | Return the caller's bookings with event details. |
| POST `/api/bookings/:id/cancel` | Booking owner | Cancel a confirmed booking before the event starts. |

## Verification

| From | Commands |
| --- | --- |
| Root | `npm ci && npm run lint` |
| Backend | `npm run db:migrate:test`, `npm test`, `npm run typecheck`, `npm run build` |
| Frontend | `npm test`, `npm run build` |
| Browser | From frontend, run `npx playwright install chromium` once, then `npm run test:e2e`. Use `PLAYWRIGHT_CHANNEL=chrome` to use installed Chrome. Ports 3100 and 5174 must be free. |

The browser suite starts its own backend and frontend, validates the isolated DB target, and seeds scoped test records. To regenerate screenshots, add `CAPTURE_SCREENSHOTS=1` to the browser test command.

## Screenshots

![Desktop event discovery](screenshots/events-desktop.png)

[Mobile event discovery](screenshots/events-mobile.png) · [My Bookings](screenshots/my-bookings.png) · [Administrator event management](screenshots/admin-events.png)

## Known limitations

The MVP does not process payments or send email. Authentication uses a two-hour bearer session in tab-scoped storage. It has no refresh mechanism. Event discovery is suitable for a small catalog and currently returns the full matching set. Production hosting, rate limiting, and pagination are possible follow-on work.

## My AI Usage

OpenAI Codex helped interpret the assessment, plan the architecture, implement the backend and frontend, write and run tests, investigate failures, and draft documentation. It captured the screenshots by running the actual application in Chrome. PostgreSQL integration tests were used to verify behavior where code inspection alone could miss races or rollback defects. AI assistance accelerated scaffolding and troubleshooting. Its output still needed executable verification, especially for time-sensitive SQL, dependencies, and the browser–API contract.

The user supplied the project requirements, setup choices, the initial GitHub repository, and the progression from reviewed milestones to autonomous execution. The user's personal reflection on how AI affected their learning and workflow remains to be added by the user. The status of original conversation records is documented in [prompts/](prompts/README.md).


The AI co-author email follows the format provided in the assessment instructions. GitHub appears to associate this email with an existing account named `ai` (Andrey Sitnik). The intended co-author is OpenAI Codex, not that individual.