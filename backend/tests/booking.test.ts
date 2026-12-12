import { randomUUID } from "node:crypto";
import request from "supertest";
import { beforeAll, expect, test } from "vitest";
import { app } from "../src/app.js";
import { fixtures, futureDate } from "./fixtures.js";

const api = request(app);
const data = fixtures();
let user: Awaited<ReturnType<typeof data.user>>;
let second: typeof user;
let admin: typeof user;

beforeAll(async () => {
  [user, second, admin] = await Promise.all([data.user(), data.user(), data.user("ADMIN")]);
});

function book(eventId: string, tickets: unknown, authorization = user.authorization) {
  return api.post(`/api/events/${eventId}/book`).set("Authorization", authorization).send({ tickets });
}

async function inventory(id: string) {
  const event = await data.pool.query<{ availableSeats: number }>('SELECT "availableSeats" FROM "Event" WHERE id = $1', [id]);
  const bookings = await data.pool.query<{ totalPrice: string; tickets: number }>(
    'SELECT "totalPrice", tickets FROM "Booking" WHERE "eventId" = $1 ORDER BY "bookedAt"',
    [id],
  );
  return { seats: event.rows[0].availableSeats, bookings: bookings.rows };
}

test("stores the exact historical total and deducts seats", async () => {
  const id = await data.event({ price: "19.99" });
  const response = await book(id, 3);
  expect(response.status).toBe(201);
  expect(response.body.booking).toMatchObject({
    eventId: id, userId: user.id, tickets: 3, totalPrice: "59.97", status: "CONFIRMED",
  });
  expect(await inventory(id)).toEqual({ seats: 7, bookings: [{ totalPrice: "59.97", tickets: 3 }] });
  const update = await api.put(`/api/events/${id}`).set("Authorization", admin.authorization).send({ ticketPrice: "25" });
  expect(update.status).toBe(200);
  expect((await inventory(id)).bookings[0].totalPrice).toBe("59.97");
  expect((await api.delete(`/api/events/${id}`).set("Authorization", admin.authorization)).status).toBe(409);
});

test.each([0, -1, 1.5, "2", null])("rejects quantity %j without changing inventory", async (tickets) => {
  const id = await data.event();
  expect((await book(id, tickets)).status).toBe(400);
  expect(await inventory(id)).toEqual({ seats: 10, bookings: [] });
});

test.each([
  { dateTime: futureDate(-1) }, { seats: 0 }, { seats: 2 },
])("rejects past or unavailable events %j without writing", async (input) => {
  const id = await data.event(input);
  expect((await book(id, 3)).status).toBe(409);
  expect(await inventory(id)).toEqual({ seats: input.seats ?? 10, bookings: [] });
});

test("requires authentication and returns 404 for an unknown event", async () => {
  const id = randomUUID();
  expect((await api.post(`/api/events/${id}/book`).send({ tickets: 1 })).status).toBe(401);
  const response = await book(id, 1);
  expect(response.status).toBe(404);
  expect(response.body).toEqual({ error: "Event not found." });
});

test("only one simultaneous seven-seat request can claim ten seats", async () => {
  const id = await data.event();
  const responses = await Promise.all([book(id, 7), book(id, 7, second.authorization)]);
  expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
  expect(await inventory(id)).toEqual({ seats: 3, bookings: [{ totalPrice: "1753.50", tickets: 7 }] });
});

test("rolls back seat deduction if booking persistence fails", async () => {
  const id = await data.event();
  const identifier = `fail_booking_${id.replaceAll("-", "")}`;
  await data.pool.query(`CREATE FUNCTION "${identifier}"() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN RAISE EXCEPTION 'fixture booking insert failure'; END;
  $$`);
  try {
    await data.pool.query(`CREATE TRIGGER "${identifier}" BEFORE INSERT ON "Booking"
      FOR EACH ROW WHEN (NEW."eventId" = '${id}'::uuid) EXECUTE FUNCTION "${identifier}"()`);
    try {
      expect((await book(id, 2)).status).toBe(500);
      expect(await inventory(id)).toEqual({ seats: 10, bookings: [] });
    } finally {
      await data.pool.query(`DROP TRIGGER "${identifier}" ON "Booking"`);
    }
  } finally {
    await data.pool.query(`DROP FUNCTION "${identifier}"()`);
  }
});
