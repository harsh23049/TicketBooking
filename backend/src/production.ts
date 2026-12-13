import { useProductionDatabase } from "./config/database.js";
import { ProductionConfigError, productionConnection } from "./config/production.js";

try {
  const url = productionConnection(process.env, "DATABASE_URL");
  const frontendOrigin = process.env.FRONTEND_ORIGIN;
  if (frontendOrigin) {
    const parsed = URL.parse(frontendOrigin);
    if (!parsed || !["http:", "https:"].includes(parsed.protocol) || parsed.origin !== frontendOrigin) {
      throw new ProductionConfigError("FRONTEND_ORIGIN must be a single HTTP(S) origin without a trailing slash or path.");
    }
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
