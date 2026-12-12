import "dotenv/config";
import { defineConfig } from "prisma/config";

const testUrl = new URL(process.env.TEST_DATABASE_URL ?? "");

if (
  !["postgres:", "postgresql:"].includes(testUrl.protocol) ||
  testUrl.hostname !== "127.0.0.1" ||
  testUrl.port !== "5433" ||
  testUrl.pathname !== "/ticketbooking_test" ||
  testUrl.username !== "ticketbooking_test"
) {
  throw new Error("TEST_DATABASE_URL must target the local Compose test database.");
}

export const testDatabaseUrl = testUrl.toString();

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: testDatabaseUrl },
});
