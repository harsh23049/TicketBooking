# Technical handover

## Functional result

The eleven required business endpoints and all customer and administrator screens work with persistent PostgreSQL. Chrome verified the principal user journeys. The repository includes the working application, migration history, executable tests, browser screenshots, and reference documentation. See [requirements](REQUIREMENTS.md) for submission-level status and [tests](TEST_REPORT.md) for executed evidence.

## Repository map

```text
.
├── AGENTS.md
├── README.md
├── compose.yaml
├── eslint.config.js
├── package.json and package-lock.json
├── backend/
│   ├── prisma/               User, Event, Booking, and three SQL migrations
│   ├── scripts/              Admin provisioning, demo seed, browser fixture server
│   ├── src/
│   │   ├── app.ts and server.ts
│   │   ├── config/           PostgreSQL adapter and JWT
│   │   ├── middleware/       Authentication, authorization, errors
│   │   └── modules/          Auth, events, bookings
│   ├── tests/                Seven HTTP/PostgreSQL test files and scoped fixtures
│   └── package, Prisma, TypeScript and Vitest configuration
├── frontend/
│   ├── src/                  React pages, session, API client, UI and utility tests
│   ├── e2e/                  Two Chrome integration journeys
│   └── package, Vite, TypeScript and Playwright configuration
├── docs/                     Architecture, requirements, progress, and test report
├── screenshots/              Four real Chrome captures
└── prompts/                  Original AI history status and completion instructions
```

## Review for the interview

1. Read [schema.prisma](../backend/prisma/schema.prisma) and the three migrations. Explain application normalization versus database uniqueness, historical decimal totals, and restrictive foreign keys.
2. Read [auth.service.ts](../backend/src/modules/auth/auth.service.ts), [auth middleware](../backend/src/middleware/auth.ts), and the [session provider](../frontend/src/session.tsx). Explain password hashing, token expiry, safe public fields, and why the backend reloads roles.
3. Read [booking.service.ts](../backend/src/modules/bookings/booking.service.ts) alongside [booking.test.ts](../backend/tests/booking.test.ts) and [cancellation.test.ts](../backend/tests/cancellation.test.ts). Explain why a transaction containing an unguarded read and write can still oversell, why the event row is locked before wall-clock checks, and what rolls back when an insert or restoration fails.
4. Read [event.service.ts](../backend/src/modules/events/event.service.ts) and [events-page.tsx](../frontend/src/events-page.tsx). Explain combined filters, seat refresh on conflicts, fixed-decimal display, and how the API remains the authority on availability.

## Submission items

Follow [README setup](../README.md#local-setup). The initial README commit is preserved. Genuine RED/GREEN commits record all six significant backend cycles. Authentication behavior and booking concurrency were tested before the respective implementations. A remote GitHub URL is configured. Use a public link if an anonymous reader can access it. For a private submission, include the remaining AI artifacts in Git, then create and verify a Git bundle as described in the assessment.

The active Codex session cannot be captured in its entirety until it ends and may include private tool and environment metadata. Use the native record or an original share link after review. Collect any external AI sessions and add the user's own reflection to My AI Usage. Full submission readiness depends on those artifacts. The documented functionality is complete without deployment.
