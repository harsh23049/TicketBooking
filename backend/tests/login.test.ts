import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import { Pool } from "pg";
import request from "supertest";
import { afterAll, beforeAll, expect, test } from "vitest";
import { testDatabaseUrl } from "../prisma.test.config.js";
import { app } from "../src/app.js";

const database = new Pool({ connectionString: testDatabaseUrl });
const email = `login-${randomUUID()}@example.test`;
const password = "Login-integration-passphrase";
const api = request(app);
let userId: string;

beforeAll(async () => {
  const result = await api.post("/api/auth/register").send({ name: "Test Login", email, password });
  expect(result.status).toBe(201);
  userId = result.body.user.id;
});

afterAll(async () => {
  try {
    await database.query('DELETE FROM "User" WHERE email = $1', [email]);
  } finally {
    await database.end();
  }
});

test("returns a signed, expiring token and a safe public user", async () => {
  const response = await api.post("/api/auth/login").send({ email: email.toUpperCase(), password });
  expect(response.status).toBe(200);
  expect(response.body.user).toEqual({ id: userId, email, name: "Test Login", role: "USER" });
  const claims = jwt.verify(response.body.token, process.env.JWT_SECRET!, { algorithms: ["HS256"] });
  expect(claims).toMatchObject({ sub: userId, exp: expect.any(Number) });
  const profile = await api.get("/api/auth/me").set("Authorization", `Bearer ${response.body.token}`);
  expect(profile.status).toBe(200);
  expect(profile.body.user).toEqual(response.body.user);
});

test.each(["wrong password", "unknown email"])("rejects %s with the same error", async (scenario) => {
  const response = await api.post("/api/auth/login").send({
    email: scenario === "unknown email" ? `unknown-${randomUUID()}@example.test` : email,
    password: scenario === "wrong password" ? "incorrect-passphrase" : password,
  });
  expect(response.status).toBe(401);
  expect(response.body).toEqual({ error: "Invalid email or password." });
});

test("rejects malformed login input", async () => {
  expect((await api.post("/api/auth/login").send({ email: false })).status).toBe(400);
});

test.each(["missing", "invalid", "expired"])("rejects a %s token", async (scenario) => {
  const call = api.get("/api/auth/me");
  if (scenario !== "missing") {
    const token = scenario === "expired"
      ? jwt.sign({}, process.env.JWT_SECRET!, { subject: userId, expiresIn: -1 })
      : "invalid";
    call.set("Authorization", `Bearer ${token}`);
  }
  expect((await call).status).toBe(401);
});
