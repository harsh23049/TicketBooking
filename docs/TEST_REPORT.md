# Verification report

Run on 12 December 2026 with Node `24.24.0`, PostgreSQL `16.16`, Vitest `5.1.2`, and Chrome via Playwright.

| Gate | Observed result |
| --- | --- |
| Backend HTTP and PostgreSQL integration suite | 54 passed across 7 files |
| Backend coverage | 93.51% statements, 83.72% branches, 97.82% functions, 94.70% lines |
| Frontend unit suite | 3 passed. Covers booking and cancellation eligibility and local-day filter bounds. |
| Frontend utility coverage | 60% of lines in the scoped formatting module. |
| Browser suite | 2 real Chrome journeys passed on the isolated PostgreSQL database |
| Lint, backend TypeScript, backend production build, frontend TypeScript and Vite build | Passed |
| Prisma migration status | All three migrations applied in dev and test |
| Clean tracked archive | Three clean installs, lint, both builds, test migration check, and frontend unit tests passed. |
| Admin CLI | Verified bcrypt storage, ADMIN role, and duplicate refusal for a disposable test account. |
| npm audit | 0 reported vulnerabilities in root, backend, and frontend at verification time |

npm emitted dependency lifecycle-script review notices on clean install. Generation, builds, and checks completed successfully.

## Database and browser evidence

Booking concurrency sent two parallel seven-seat requests against ten seats and confirmed one success, one conflict, one persisted booking, and three remaining seats. A PostgreSQL trigger forced a booking insert failure and the seat decrement rolled back. Cancellation concurrency confirmed exactly one success and exactly one restoration. A deliberately inconsistent test fixture forced the restoration check to fail and the cancellation status rolled back.

Chrome verified signup, sign-in, protected routing, the admin guard, invalid-session recovery, combined name/venue/price search, sold-out controls, booking quantity, keyboard dialog dismissal, a persisted booking, cancellation, and restored inventory. The admin flow created an event, edited its name, added seats, verified visibility on the customer dashboard, and deleted it. Customer mobile verification used a 390-pixel viewport and checked for horizontal overflow. The four screenshots are captures of those real application sessions.

## Dependency advisory

Prisma 7.10.1 pinned a configuration dependency on Effect 3.20.0. The scoped npm override updates that dependency to Effect 3.22.1 while retaining Prisma 7.10.1. Regeneration, migration verification, builds, and the database regression suite passed with the override. Revisit the override when a supported Prisma release updates the upstream pin. [Effect advisory](https://github.com/advisories/GHSA-7589-6fvf-x4pw) · [Prisma tracking issue](https://github.com/prisma/orm/issues/31125)
