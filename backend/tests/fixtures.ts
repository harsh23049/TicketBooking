import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { afterAll } from "vitest";
import { testDatabaseUrl } from "../prisma.test.config.js";
import { issueToken } from "../src/config/auth.js";

export const futureDate = (days = 1) => new Date(Date.now() + days * 86_400_000).toISOString();

export function eventInput(fields: Record<string, unknown> = {}) {
  return {
    eventCode: randomUUID(),
    name: "Live at the Hall",
    venue: "City Hall",
    category: "Music",
    dateTime: futureDate(),
    ticketPrice: "250.50",
    totalSeats: 10,
    ...fields,
  };
}

export function fixtures() {
  const pool = new Pool({ connectionString: testDatabaseUrl });
  const users = new Set<string>();
  const events = new Set<string>();

  afterAll(async () => {
    try {
      if (events.size) await pool.query('DELETE FROM "Event" WHERE id = ANY($1::uuid[])', [[...events]]);
      await pool.query('DELETE FROM "User" WHERE id = ANY($1::uuid[])', [[...users]]);
    } finally {
      await pool.end();
    }
  });

  return {
    pool,
    users,
    events,
    async user(role: "USER" | "ADMIN" = "USER") {
      const id = randomUUID();
      users.add(id);
      await pool.query(
        'INSERT INTO "User" (id, name, email, "passwordHash", role) VALUES ($1, $2, $3, $4, $5)',
        [id, "Integration account", `${id}@example.test`, "fixture-no-login", role],
      );
      return { id, authorization: `Bearer ${issueToken(id)}` };
    },
  };
}
