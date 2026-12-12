import { defineConfig } from "prisma/config";
import {
  PRODUCTION_SCHEMA,
  ProductionConfigError,
  productionConnection,
  productionConnectionDigest,
  readProductionEnvironment,
} from "./src/config/production.js";

const url = productionConnection(readProductionEnvironment(), "DIRECT_URL");
if (process.env.TICKETBOOKING_MIGRATION_DIGEST !== productionConnectionDigest(url)) {
  throw new ProductionConfigError("Use the guarded production migration command with verified connection settings.");
}
url.searchParams.set("schema", PRODUCTION_SCHEMA);

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: url.toString() },
});
