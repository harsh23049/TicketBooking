# Neon production database

The backend uses the Neon AWS Singapore endpoint for the `production` branch and database `ticketbooking_prod`. The production commands load `backend/.env.production` explicitly. Standard local commands still use their existing development and test configuration.

## Configure and check offline

From the repository root, verify that the local file is ignored:

```sh
git check-ignore -v backend/.env.production
```

If a fresh checkout has no production file, create it with restricted permissions:

```sh
(umask 077; set -C; printf 'DATABASE_URL=\nDIRECT_URL=\nNEON_DIRECT_HOST=\n' > backend/.env.production)
```

In Neon Connect, select the `production` branch and `ticketbooking_prod` database. Edit `backend/.env.production` locally:

| Key | Value |
| --- | --- |
| `DATABASE_URL` | Full pooled connection string with the `-pooler` hostname |
| `DIRECT_URL` | Full direct connection string with the regular hostname |
| `NEON_DIRECT_HOST` | Direct hostname only, copied from the production endpoint. Omit the protocol, credentials, port, and path. |

Wrap the connection strings in double quotes and keep Neon's `sslmode=require` and any `channel_binding` parameter. The endpoint pin is explicit so a string copied from a different branch fails validation.

With Node 24 and the backend dependencies installed, run the offline check:

```sh
npm --prefix backend run db:preflight:prod
```

This validates both URLs and checks that the Prisma schema and migration files match the current Git commit. It opens no database connection.

## Apply migrations after approval

```sh
npm --prefix backend run db:migrate:prod
```

The command runs the same local checks, connects to the pinned direct endpoint, verifies `current_database()`, and invokes the project’s Prisma CLI with `migrate deploy`. Connection strings stay out of command arguments and terminal output. Use this command for production migrations from a Git checkout.

The application and Prisma migration history use the `ticketbooking` PostgreSQL schema. Prisma rejected the initial deploy in a local rehearsal when the sample table made `public` nonempty. A separate schema let the existing committed migrations apply while preserving `public.playing_with_neon`. The direct Neon role needs permission to create the application schema. The pooled runtime role needs access to that schema and its application tables.

## Start the production API after migration

Set `JWT_SECRET` to a unique random value of at least 32 bytes, and set `FRONTEND_ORIGIN` to the actual frontend origin. Supply them in `backend/.env.production` or via the startup environment. Then run:

```sh
npm --prefix backend run build
npm --prefix backend run start:prod
```

The production entry point uses only the pooled database URL. Prisma's generated queries and the booking and cancellation SQL explicitly target the application schema, so they do not depend on session-level schema settings in the pooler.
