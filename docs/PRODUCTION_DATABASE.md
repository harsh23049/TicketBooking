# Neon production database

The backend uses the Neon AWS Singapore endpoint for the `production` branch and database `ticketbooking_prod`. The migration and provisioning commands load `backend/.env.production` explicitly. The hosted API reads its process environment. Standard local commands still use their existing development and test configuration.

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

## Provision an administrator and demo events

In the ignored `backend/.env.production` file, set these three additional variables locally. Keep the existing Neon values in place.

| Key | Value |
| --- | --- |
| `ADMIN_NAME` | Display name for the administrator |
| `ADMIN_EMAIL` | An email address you control. The script trims and lowercases it. |
| `ADMIN_PASSWORD` | A unique generated password. The shared validator requires at least eight characters and accepts up to 72 UTF-8 bytes. |

Run the offline preflight first:

```sh
npm --prefix backend run db:provision:prod:check
```

After approving the production data changes, apply the plan. In a fresh checkout, run `npm --prefix backend run db:generate` first to generate the Prisma client.

```sh
npm --prefix backend run db:provision:prod
```

The apply command reruns the production URL and committed-migration guards, then verifies `current_database()` on the pinned direct Neon connection before writing. It provisions the administrator and demo events in one transaction in the `ticketbooking` schema. The administrator uses the same bcrypt cost as existing provisioning. An account with the same normalized email and existing ADMIN role is kept as is. If a regular account owns the email, the command stops and rolls back. After successful provisioning, remove the three `ADMIN_*` values from the file. Your configured administrator password remains valid.

The ten fictional demo events have stable codes, ten categories, India-local start times on future dates, INR prices, and initial availability equal to capacity. Reruns skip existing event codes and preserve their dates, prices, and inventory. The command adds only administrator and event records.

## Render dashboard configuration

| Setting | Value |
| --- | --- |
| Service type | Web Service |
| Repository | `harsh23049/TicketBooking` |
| Root directory | `backend` |
| Branch | `main` |
| Runtime | Node |
| Node.js version | `24.24.0`, set with `NODE_VERSION` |
| Build command | `npm ci --include=dev && npm run build` |
| Start command | `npm start` |
| Health check path | `/api/health` |

Set the following values in Render's environment settings:

| Key | Value |
| --- | --- |
| `NODE_VERSION` | `24.24.0` |
| `DATABASE_URL` | The full pooled Neon URL for `ticketbooking_prod`, with the `-pooler` hostname and original TLS parameters |
| `NEON_DIRECT_HOST` | The already pinned direct Neon hostname, used to validate the pooled endpoint |
| `JWT_SECRET` | A unique random secret of at least 32 bytes |
| `FRONTEND_ORIGIN` | Once Vercel is live, set the exact HTTPS origin, for example `https://your-project.vercel.app`. Omit the trailing slash and path. Until this is set, cross-origin browser requests receive no CORS permission. |
| `PORT` | Supplied by Render. The server binds to `0.0.0.0` on that port. |

The build installs locked dependencies, generates the Prisma client, and compiles TypeScript. `npm start` opens the HTTP listener using dashboard variables. `npm run start:prod` is an alias for the same entry point. Migrations and provisioning remain separate operator commands. The `/api/health` endpoint verifies HTTP liveness. Prisma uses the pooled database URL and explicitly targets the `ticketbooking` schema. Keep `DIRECT_URL` and the `ADMIN_*` variables in local operator configuration.

For development, `npm run dev` loads `.env` with watch mode. To run the compiled server with the local development file, use `npm run start:local` from `backend/`.

## Optional local production startup

For an explicit local run using the ignored production environment file, configure `JWT_SECRET` and the desired `FRONTEND_ORIGIN` in `backend/.env.production`. Then run:

```sh
npm --prefix backend run build
npm --prefix backend run start:prod:local
```
