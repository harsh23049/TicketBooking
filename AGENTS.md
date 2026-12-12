# TicketBooking

Build the Incubyte Event Ticket Booking System as a modular monolith. Keep the Express/strict TypeScript backend and React/Vite/Tailwind frontend independently runnable. Use Prisma 7 with PostgreSQL, Zod validation, JWT authentication, and bcrypt password hashing. Keep controllers thin and put business rules in services. Code, comments, docs, and commit messages are in English.

## Data integrity

Use database uniqueness for normalized emails and event codes. Public registration always creates a USER. Use exact decimal prices, snapshot booking totals, and store timestamps in UTC. Deduct seats with an atomic availability and start-time check and persist the booking in the same transaction. Guard cancellation by owner, start time, and confirmed status. Restore seats in the same transaction. Maintain 0 <= availableSeats <= totalSeats. Increase capacity through add-seats. Reject deletion of events with booking history.

## Development workflow

Write meaningful Vitest/Supertest tests first. Run and commit a behavioral RED before implementing each significant backend slice. Continue autonomously through GREEN and regression checks. Run focused and regression tests after implementation and refactor only when justified. Use an isolated real PostgreSQL test database to verify transactions and concurrency. From backend, run npm test, npm run typecheck, and npm run build. See docs/PROGRESS.md for the current milestone.

Commit and push verified milestones to the existing remote. Escalate destructive operations, major scope changes, and deployment decisions. Every AI-assisted commit needs two empty lines before the AI co-author trailer. Preserve all original AI session histories or public share links in prompts/ and document actual usage under My AI Usage in the README. Keep secrets out of Git.

Prioritize assessment requirements. Avoid microservices, Redis, payments, and unrelated infrastructure. Explain engineering decisions in concise Hinglish.
