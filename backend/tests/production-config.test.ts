import { expect, test } from "vitest";
import { productionConnection } from "../src/config/production.js";

const host = "ep-example-endpoint.c-2.ap-southeast-1.aws.neon.tech";
const direct = `postgresql://fixture:fake@${host}/ticketbooking_prod?sslmode=require&channel_binding=require`;
const pooledHost = host.replace(".", "-pooler.");
const pooled = direct.replace(host, pooledHost);
const environment = { NEON_DIRECT_HOST: host, DATABASE_URL: pooled, DIRECT_URL: direct };

test("accepts the direct and pooled addresses of the pinned Singapore endpoint", () => {
  expect(productionConnection(environment, "DIRECT_URL").hostname).toBe(host);
  expect(productionConnection(environment, "DATABASE_URL").hostname).toBe(pooledHost);
});

test.each([
  ["a different Neon endpoint", direct.replace(host, `other-${host}`)],
  ["a pooled endpoint", pooled],
  ["the wrong database", direct.replace("ticketbooking_prod", "ticketbooking_dev")],
  ["a localhost endpoint", direct.replace(host, "127.0.0.1")],
  ["a different port", direct.replace(host, `${host}:5433`)],
  ["overriding connection parameters", direct + "&host=127.0.0.1"],
  ["another schema", direct + "&schema=public"],
  ["TLS disabled", direct.replace("sslmode=require", "sslmode=disable")],
])("rejects %s for production migrations", (_name, url) => {
  expect(() => productionConnection({ ...environment, DIRECT_URL: url }, "DIRECT_URL")).toThrow();
});

test("rejects a direct runtime address and an unpinned endpoint", () => {
  expect(() => productionConnection({ ...environment, DATABASE_URL: direct }, "DATABASE_URL")).toThrow();
  expect(() => productionConnection({ ...environment, NEON_DIRECT_HOST: undefined }, "DIRECT_URL")).toThrow();
});

test("reports malformed values without including the connection string in the error", () => {
  const invalid = "invalid://fixture:fake-value";
  expect(() => productionConnection({ ...environment, DIRECT_URL: invalid }, "DIRECT_URL"))
    .toThrow(/^DIRECT_URL must be a valid PostgreSQL connection string\.$/);
});
