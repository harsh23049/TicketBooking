import { randomUUID } from "node:crypto";
import request from "supertest";
import { beforeAll, expect, test } from "vitest";
import { app } from "../src/app.js";
import { eventInput, fixtures, futureDate } from "./fixtures.js";

const api = request(app);
const data = fixtures();
let admin: string;
let customer: string;

beforeAll(async () => {
  admin = (await data.user("ADMIN")).authorization;
  customer = (await data.user()).authorization;
});

async function create(input = eventInput()) {
  const response = await api.post("/api/events").set("Authorization", admin).send(input);
  if (response.status === 201) data.events.add(response.body.event.id);
  return response;
}

test("requires authentication and admin privileges on event creation", async () => {
  expect((await api.post("/api/events").send(eventInput())).status).toBe(401);
  expect((await api.post("/api/events").set("Authorization", customer).send(eventInput())).status).toBe(403);
});

test("persists an event with matching capacity and available seats", async () => {
  const input = eventInput();
  const response = await create(input);
  expect(response.status).toBe(201);
  expect(response.body.event).toMatchObject({
    id: expect.any(String), name: input.name, totalSeats: 10, availableSeats: 10,
  });
  const stored = await data.pool.query('SELECT "availableSeats" FROM "Event" WHERE id = $1', [response.body.event.id]);
  expect(stored.rows).toEqual([{ availableSeats: 10 }]);
});

test("rejects duplicate codes on create and update, regardless of case", async () => {
  const first = await create(eventInput({ eventCode: `hall-${randomUUID()}` }));
  const second = await create();
  expect(first.status).toBe(201);
  expect(second.status).toBe(201);
  const code = first.body.event.eventCode.toLowerCase();
  expect((await create(eventInput({ eventCode: code }))).status).toBe(409);
  const update = await api.put(`/api/events/${second.body.event.id}`).set("Authorization", admin).send({ eventCode: code });
  expect(update.status).toBe(409);
});

test.each([{ ticketPrice: "-1" }, { dateTime: futureDate(-1) }, { totalSeats: 1.5 }, { category: " " }, { eventCode: "bad code" }])(
  "rejects invalid creation input %j",
  async (input) => {
    expect((await create(eventInput(input))).status).toBe(400);
  },
);

test("updates metadata, rejects inventory edits, adds seats and deletes", async () => {
  const response = await create();
  expect(response.status).toBe(201);
  const path = `/api/events/${response.body.event.id}`;
  for (const call of [api.put(path).send({ name: "Blocked" }), api.delete(path), api.post(path + "/add-seats").send({ seats: 2 })]) {
    expect((await call.set("Authorization", customer)).status).toBe(403);
  }
  const updated = await api.put(path).set("Authorization", admin).send({ name: "Updated", ticketPrice: "0" });
  expect(updated.status).toBe(200);
  expect(updated.body.event).toMatchObject({ name: "Updated", totalSeats: 10, availableSeats: 10 });
  expect((await api.put(path).set("Authorization", admin).send({ availableSeats: 99 })).status).toBe(400);
  expect((await api.post(path + "/add-seats").set("Authorization", admin).send({ seats: 0 })).status).toBe(400);
  const added = await api.post(path + "/add-seats").set("Authorization", admin).send({ seats: 3 });
  expect(added.status).toBe(200);
  expect(added.body.event).toMatchObject({ totalSeats: 13, availableSeats: 13 });
  expect((await api.delete(path).set("Authorization", admin)).status).toBe(204);
  expect((await api.delete(path).set("Authorization", admin)).status).toBe(404);
});

test("rejects malformed identifiers", async () => {
  expect((await api.delete("/api/events/malformed").set("Authorization", admin)).status).toBe(400);
});
