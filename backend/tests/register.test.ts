import { randomUUID } from "node:crypto";
import { compare } from "bcrypt";
import { Pool } from "pg";
import request from "supertest";
import { afterAll, expect, test } from "vitest";
import { testDatabaseUrl } from "../prisma.test.config.js";
import { app } from "../src/app.js";

const database = new Pool({ connectionString: testDatabaseUrl });
const testEmails = new Set<string>();
const password = "Registration-test-passphrase";

function registration() {
  const email = `registration-${randomUUID()}@example.test`;
  testEmails.add(email);
  return { name: "Sam Lee", email, password };
}

afterAll(async () => {
  try {
    await database.query('DELETE FROM "User" WHERE email = ANY($1)', [[...testEmails]]);
  } finally {
    await database.end();
  }
});

test("creates a user with a normalized email and stores a bcrypt hash", async () => {
  const input = registration();
  const response = await request(app)
    .post("/api/auth/register")
    .send({ ...input, email: ` ${input.email.toUpperCase()} ` });

  expect(response.status).toBe(201);
  expect(response.body.user).toEqual({
    id: expect.any(String),
    name: input.name,
    email: input.email,
    role: "USER",
  });
  expect(response.body).not.toHaveProperty("passwordHash");

  const { rows } = await database.query<{ passwordHash: string }>(
    'SELECT "passwordHash" FROM "User" WHERE id = $1 AND email = $2',
    [response.body.user.id, input.email],
  );
  expect(rows).toHaveLength(1);
  expect(rows[0].passwordHash).not.toBe(password);
  expect(await compare(password, rows[0].passwordHash)).toBe(true);
});

test("rejects a normalized email that already exists", async () => {
  const input = registration();
  await database.query(
    'INSERT INTO "User" (id, name, email, "passwordHash") VALUES ($1, $2, $3, $4)',
    [randomUUID(), input.name, input.email, "duplicate-test-fixture"],
  );

  const response = await request(app)
    .post("/api/auth/register")
    .send({ ...input, email: input.email.toUpperCase() });

  expect(response.status).toBe(409);
});

test("rejects an invalid email without creating a user", async () => {
  const input = { ...registration(), email: `invalid-${randomUUID()}` };
  testEmails.add(input.email);
  const response = await request(app).post("/api/auth/register").send(input);

  expect(response.status).toBe(400);
  const { rows } = await database.query('SELECT id FROM "User" WHERE email = $1', [input.email]);
  expect(rows).toHaveLength(0);
});

test("ignores an injected admin role during public registration", async () => {
  const input = registration();
  const response = await request(app).post("/api/auth/register").send({ ...input, role: "ADMIN" });

  expect(response.status).toBe(201);
  expect(response.body.user.role).toBe("USER");
  const { rows } = await database.query('SELECT role FROM "User" WHERE email = $1', [input.email]);
  expect(rows).toEqual([{ role: "USER" }]);
});
