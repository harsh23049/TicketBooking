import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";

import { PRODUCTION_SCHEMA } from "./production.js";

let client: PrismaClient | undefined;
let productionUrl: string | undefined;

export function useProductionDatabase(connectionString: string) {
  if (client) throw new Error("The database client is already initialized.");
  productionUrl = connectionString;
}

export function databaseSchema() {
  return productionUrl ? PRODUCTION_SCHEMA : "public";
}

export function database() {
  if (!client) {
    const connectionString = productionUrl ?? process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is required.");
    client = new PrismaClient({
      adapter: new PrismaPg(
        { connectionString, enableChannelBinding: Boolean(productionUrl) },
        { schema: databaseSchema() },
      ),
    });
  }
  return client;
}
