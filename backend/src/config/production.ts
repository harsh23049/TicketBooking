import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { parse } from "dotenv";

export const PRODUCTION_SCHEMA = "ticketbooking";
export const PRODUCTION_DATABASE = "ticketbooking_prod";
const neonSingaporeHost = /^ep-[a-z0-9]+(?:-[a-z0-9]+)*(?:\.c-\d+)?\.ap-southeast-1\.aws\.neon\.tech$/;
const allowedParameters = new Set(["sslmode", "channel_binding", "schema"]);

export class ProductionConfigError extends Error {}

export function readProductionEnvironment() {
  try {
    return parse(readFileSync(new URL("../../.env.production", import.meta.url)));
  } catch {
    throw new ProductionConfigError("Could not read backend/.env.production.");
  }
}

export function productionConnection(
  environment: Readonly<Record<string, string | undefined>>,
  key: "DATABASE_URL" | "DIRECT_URL",
) {
  const directHost = environment.NEON_DIRECT_HOST;
  if (!directHost || !neonSingaporeHost.test(directHost) || directHost.split(".")[0].endsWith("-pooler")) {
    throw new ProductionConfigError("NEON_DIRECT_HOST must be the production direct Neon hostname in AWS Singapore.");
  }

  const value = environment[key];
  if (!value) throw new ProductionConfigError(`${key} is required for the production database.`);

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new ProductionConfigError(`${key} must be a valid PostgreSQL connection string.`);
  }

  const pooled = key === "DATABASE_URL";
  const expectedHost = pooled ? directHost.replace(".", "-pooler.") : directHost;
  if (
    !["postgresql:", "postgres:"].includes(url.protocol) ||
    url.hostname !== expectedHost ||
    (url.port !== "" && url.port !== "5432") ||
    url.pathname !== `/${PRODUCTION_DATABASE}` ||
    !url.username ||
    !url.password ||
    url.hash
  ) {
    throw new ProductionConfigError(`${key} must use the pinned ${pooled ? "pooled" : "direct"} Neon endpoint and ticketbooking_prod database.`);
  }

  for (const parameter of url.searchParams.keys()) {
    if (!allowedParameters.has(parameter) || url.searchParams.getAll(parameter).length !== 1) {
      throw new ProductionConfigError(`${key} contains an unsupported or repeated connection parameter.`);
    }
  }
  if (url.searchParams.get("sslmode") !== "require") {
    throw new ProductionConfigError(`${key} must include sslmode=require from Neon.`);
  }
  const schema = url.searchParams.get("schema");
  if (schema !== null && schema !== PRODUCTION_SCHEMA) {
    throw new ProductionConfigError(`${key} must use the ticketbooking schema. Copy the connection string from Neon Connect.`);
  }

  return url;
}


export function productionConnectionDigest(url: URL) {
  return createHash("sha256").update(url.href).digest("hex");
}
