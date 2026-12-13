import { ProductionConfigError, productionConnection, readProductionEnvironment } from "../src/config/production.js";
import { demoEventRows, provisionProductionData, readAdminInput } from "./setup-data.js";

async function run() {
  const action = process.argv[2];
  if (process.argv.length !== 3 || (action !== "check" && action !== "apply")) {
    throw new ProductionConfigError("Use db:provision:prod:check or db:provision:prod without extra arguments.");
  }
  const environment = readProductionEnvironment();
  productionConnection(environment, "DATABASE_URL");
  const directUrl = productionConnection(environment, "DIRECT_URL");
  const admin = readAdminInput(environment);
  if (!admin.success) {
    throw new ProductionConfigError("Set valid ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD values in backend/.env.production.");
  }
  if (action === "check") {
    console.log(`Production provisioning plan: one administrator and ${demoEventRows("production").length} demo events. No database connection was opened.`);
    return;
  }

  const { database, useProductionDatabase } = await import("../src/config/database.js");
  useProductionDatabase(directUrl.href);
  const client = database();
  try {
    const { administrator, events } = await provisionProductionData(client, admin.data);
    console.log(administrator === "created" ? "Administrator created." : "Administrator already exists. Existing credentials were kept.");
    console.log(`Demo events: ${events.created} created, ${events.existing} existing codes kept.`);
  } finally {
    await client.$disconnect();
  }
}

try {
  await run();
} catch (error) {
  console.error(error instanceof ProductionConfigError ? error.message : "Production provisioning failed. Sensitive details were withheld.");
  process.exitCode = 1;
}
