# TicketBooking

An event ticket booking system for the Incubyte TDD kata. The backend foundation is in place. See [project progress](docs/PROGRESS.md) for the current implementation and test status.

## Run the backend locally

Prerequisites are Node.js 24, npm, and Docker with Compose. The project uses PostgreSQL on local ports 5434 for development and 5433 for tests.

From the repository root:

```sh
docker compose up -d --wait
cd backend
cp .env.example .env
npm ci
npm run db:migrate
npm run db:migrate:test
npm run db:generate
npm run dev
```

Call `GET http://localhost:3000/api/health` to verify the Express process is responding.

## Tests

From `backend/`, use `npm test` for the full suite or `npm test -- tests/health.test.ts` for the foundation smoke test. Registration tests use the isolated Compose test database and may intentionally be red during the TDD review stage. Use `npm run typecheck` and `npm run build` to verify TypeScript and the build.

## My AI Usage

OpenAI Codex inspected the workspace and assessment, helped plan the architecture, and drafted the backend foundation and registration tests. The user provided the project constraints and review workflow and set up the GitHub repository. This section will be updated with actual review, verification, and workflow reflections as development progresses. Original session records are still pending archival.
