import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { PRODUCTION_DATABASE, ProductionConfigError, productionConnection, productionConnectionDigest, readProductionEnvironment } from "../src/config/production.js";

async function verifyDatabase(connectionString: string) {
  const client = new Client({
    connectionString,
    enableChannelBinding: true,
    connectionTimeoutMillis: 10_000,
    statement_timeout: 10_000,
  });
  try {
    await client.connect();
    const { rows } = await client.query<{ name: string }>("SELECT current_database() AS name");
    if (rows[0]?.name !== PRODUCTION_DATABASE) {
      throw new ProductionConfigError("Neon did not report the ticketbooking_prod database. Deploy was stopped.");
    }
  } catch (error) {
    if (error instanceof ProductionConfigError) throw error;
    throw new ProductionConfigError(
      "Could not verify the direct production connection. Check the endpoint, database and role in Neon Connect.",
    );
  } finally {
    await client.end();
  }
}

async function run() {
  const action = process.argv[2];
  if (process.argv.length !== 3 || (action !== "check" && action !== "deploy")) {
    throw new ProductionConfigError("Use npm run db:preflight:prod or npm run db:migrate:prod without extra arguments.");
  }

  const environment = readProductionEnvironment();
  productionConnection(environment, "DATABASE_URL");
  const directUrl = productionConnection(environment, "DIRECT_URL");

  const status = spawnSync("git", [
    "status", "--porcelain", "--untracked-files=all", "--ignored", "--",
    "prisma/schema.prisma", "prisma/migrations",
  ], { encoding: "utf8" });
  if (status.status !== 0 || status.stdout.trim()) {
    throw new ProductionConfigError("Run from the Git checkout with the Prisma schema and migration files matching HEAD.");
  }

  if (action === "check") {
    console.log("Production configuration verified locally. No database connection was opened.");
    return;
  }

  await verifyDatabase(directUrl.toString());

  const prisma = fileURLToPath(new URL("../node_modules/prisma/build/index.js", import.meta.url));
  const result = spawnSync(process.execPath, [
    prisma, "migrate", "deploy", "--config", "prisma.production.config.ts",
  ], {
    encoding: "utf8",
    env: {
      ...process.env,
      TICKETBOOKING_MIGRATION_DIGEST: productionConnectionDigest(directUrl),
    },
  });

  if (result.status !== 0) {
    const code = result.stderr?.match(/\bP\d{4}\b/)?.[0];
    throw new ProductionConfigError(`Production migration failed${code ? ` (${code})` : ""}. Prisma output was withheld to protect credentials.`);
  }
  console.log("Production migration deploy completed.");
}

try {
  await run();
} catch (error) {
  // Unexpected dependency and process errors may include connection details.
  console.error(error instanceof ProductionConfigError ? error.message : "Could not run the production migration command.");
  process.exitCode = 1;
}
