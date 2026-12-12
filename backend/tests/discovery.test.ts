import { randomUUID } from "node:crypto";
import request from "supertest";
import { beforeAll, expect, test } from "vitest";
import { app } from "../src/app.js";
import { fixtures, futureDate } from "./fixtures.js";

const api = request(app);
const data = fixtures();
const tag = randomUUID();
const ids: string[] = [randomUUID(), randomUUID(), randomUUID()];
const names = [`Late Jazz ${tag}`, `Early Film ${tag}`, `Past Jazz ${tag}`];
const dates = [futureDate(3), futureDate(2), futureDate(-1)];
let auth: string;
let admin: string;

beforeAll(async () => {
  auth = (await data.user()).authorization;
  admin = (await data.user("ADMIN")).authorization;
  for (const [index, id] of ids.entries()) {
    data.events.add(id);
    await data.pool.query(
      'INSERT INTO "Event" (id, "eventCode", name, venue, category, "dateTime", "ticketPrice", "totalSeats", "availableSeats", "updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,10,10,now())',
      [id, id, names[index], index === 1 ? "Cinema" : "Town Hall", index === 1 ? "Film" : "Music", dates[index], index === 1 ? "150.25" : "300.50"],
    );
  }
});

test("requires authentication for listing and search", async () => {
  expect((await api.get("/api/events")).status).toBe(401);
  expect((await api.get("/api/events/search")).status).toBe(401);
});

test("lists upcoming events chronologically", async () => {
  const response = await api.get("/api/events").set("Authorization", auth);
  expect(response.status).toBe(200);
  expect(response.body.events.filter((event: { id: string }) => ids.includes(event.id)).map((event: { id: string }) => event.id)).toEqual([ids[1], ids[0]]);
});

test("provides full history to administrators only", async () => {
  expect((await api.get("/api/events?scope=all").set("Authorization", auth)).status).toBe(403);
  const response = await api.get("/api/events?scope=all").set("Authorization", admin);
  expect(response.status).toBe(200);
  expect(response.body.events).toEqual(expect.arrayContaining([expect.objectContaining({ id: ids[2] })]));
});

test.each([
  [{ name: `late jazz ${tag}` }, 0],
  [{ name: tag, venue: "cinema" }, 1],
  [{ name: tag, category: "music" }, 0],
  [{ name: tag, dateFrom: dates[1], dateTo: dates[1] }, 1],
  [{ name: tag, minPrice: "150.25", maxPrice: "150.25" }, 1],
  [{ name: tag, venue: "hall", category: "music", dateFrom: dates[0], minPrice: "300.50" }, 0],
])("supports inclusive and combined filters %j", async (filters, match) => {
  const response = await api.get("/api/events/search").query(filters).set("Authorization", auth);
  expect(response.status).toBe(200);
  expect(response.body.events.map((event: { id: string }) => event.id)).toEqual([ids[match]]);
});

test.each([
  { minPrice: "10", maxPrice: "5" },
  { dateFrom: dates[0], dateTo: dates[1] },
  { dateFrom: "not-a-date" },
  { maxPrice: "NaN" },
])("rejects invalid filters %j", async (filters) => {
  const response = await api.get("/api/events/search").query(filters).set("Authorization", auth);
  expect(response.status).toBe(400);
});
