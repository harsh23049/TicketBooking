# Project progress

## Implementation order

- [x] Review the assessment, verify the fresh repository, and agree on the stack and design.
- [x] Verify the backend foundation and isolated PostgreSQL migrations.
- [x] Registration, login, JWT authentication, and admin authorization.
- [x] Admin event create, update, delete, and add-seats. Protected upcoming list and search by name, venue, category, date range, and price range.
- [x] Booking, historical price, and My Bookings. Verify rollback and concurrent booking against PostgreSQL.
- [x] Owner-only cancellation before start. Verify status transition, inventory restoration, and concurrent cancellation.
- [ ] React/Tailwind UI for auth, upcoming events, search, booking, My Bookings, cancellation, and admin event management.
- [ ] Fresh-clone verification, screenshots, test report, AI usage reflection and original histories, Git trailer review, and public repo or Git bundle submission.

## Current milestone

Registration and login GREEN are verified. The backend is green. Frontend and integration are next.

## Decisions

- Keep Express modules for auth, events, and bookings in a single backend. Services own business rules and Prisma owns database access.
- Use PostgreSQL 16 via Compose. The local development database is persistent on port 5434. The isolated test database is disposable on port 5433, so apply its migrations after restarting its container.
- Use exact decimal money, UTC timestamps, and atomic booking and cancellation writes. Preserve booking history by rejecting deletion of events with bookings.
- Run and commit genuine RED and GREEN steps in sequence.

## Latest verification

Both PostgreSQL containers reported healthy. The initial User migration applied successfully to development and test. Typecheck and build passed. The full suite returned one passing health test and four expected registration failures. Every registration request returned 404 because the route is still to be implemented.

npm audit reported a high-severity advisory in Effect through the Prisma development CLI dependency tree. The report suggests a breaking Prisma downgrade. Dependency remediation remains open.

Registration GREEN passed all five tests and typecheck. Login RED returned seven expected 404 failures. JWT login and profile GREEN passed all 12 tests and typecheck. The admin provisioning command is available.

## Event administration

Event schema and inventory constraints were migrated to dev and test. RED returned ten expected failures. GREEN passed all 22 tests and typecheck. Discovery is next.

## Event discovery

RED returned twelve expected failures for missing discovery behavior and one passing authorization test. GREEN passed all 35 tests and typecheck. Booking is next.

## Atomic booking

Booking schema was applied to dev and test. RED returned 12 expected failures. GREEN passed all 47 tests and typecheck, including competing seven-seat requests, exact historical pricing, restricted deletion, and rollback after a forced PostgreSQL insert failure.

## Booking history and cancellation

RED returned seven expected failures. GREEN passed all 54 tests, typecheck, and the backend production build. Tests proved owner isolation, a single restoration under concurrent cancellation, and rollback when restoration violates an inventory constraint. Six development demo events were seeded.
