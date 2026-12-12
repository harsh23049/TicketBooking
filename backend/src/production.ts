import { useProductionDatabase } from "./config/database.js";
import { ProductionConfigError, productionConnection, readProductionEnvironment } from "./config/production.js";

try {
  const environment = readProductionEnvironment();
  const url = productionConnection(environment, "DATABASE_URL");
  for (const name of ["JWT_SECRET", "FRONTEND_ORIGIN", "PORT"]) {
    if (environment[name] !== undefined) process.env[name] = environment[name];
  }

  if (Buffer.byteLength(process.env.JWT_SECRET ?? "") < 32) {
    throw new ProductionConfigError("Set JWT_SECRET to at least 32 bytes before starting the production API.");
  }
  process.env.NODE_ENV = "production";
  useProductionDatabase(url.toString());
  await import("./server.js");
} catch (error) {
  console.error(error instanceof ProductionConfigError ? error.message : "Could not start the production API.");
  process.exitCode = 1;
}
