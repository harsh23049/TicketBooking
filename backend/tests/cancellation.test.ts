import { randomUUID } from "node:crypto";
import request from "supertest";
import { beforeAll, expect, test } from "vitest";
import { app } from "../src/app.js";
import { fixtures, futureDate } from "./fixtures.js";

const api = request(app);
const data = fixtures();
let owner: Awaited<ReturnType<typeof data.user>>;
let other: typeof owner;

beforeAll(async () => {
  [owner, other] = await Promise.all([data.user(), data.user()]);
});

async function confirmedBooking(authorization = owner.authorization) {
  const eventId = await data.event();
  const response = await api.post(`/api/events/${eventId}/book`).set("Authorization", authorization).send({ tickets: 2 });
  expect(response.status).toBe(201);
  return { id: response.body.booking.id as string, eventId };
}

function cancel(id: string, authorization = owner.authorization) {
  return api.post(`/api/bookings/${id}/cancel`).set("Authorization", authorization);
}

async function state(booking: Awaited<ReturnType<typeof confirmedBooking>>) {
  const { rows } = await data.pool.query(
    'SELECT b.status, e."availableSeats" FROM "Booking" b JOIN "Event" e ON e.id = b."eventId" WHERE b.id = $1',
    [booking.id],
  );
  return rows[0];
}

test("lists only the authenticated user's bookings with event details", async () => {
  const own = await confirmedBooking();
  await confirmedBooking(other.authorization);
  expect((await api.get("/api/bookings/me")).status).toBe(401);
  const result = await api.get("/api/bookings/me").set("Authorization", owner.authorization);
  expect(result.status).toBe(200);
  const matches = result.body.bookings.filter((booking: { id: string }) => booking.id === own.id);
  expect(matches).toEqual([expect.objectContaining({
    id: own.id, tickets: 2, totalPrice: "501", event: expect.objectContaining({ id: own.eventId }),
  })]);
  for (const booking of result.body.bookings) expect(booking.userId).toBe(owner.id);
});

test("restores tickets, preserves the booking record and rejects a second cancellation", async () => {
  const booking = await confirmedBooking();
  const result = await cancel(booking.id);
  expect(result.status).toBe(200);
  expect(result.body.booking).toMatchObject({ id: booking.id, tickets: 2, status: "CANCELLED", cancelledAt: expect.any(String) });
  expect(await state(booking)).toEqual({ status: "CANCELLED", availableSeats: 10 });
  expect((await cancel(booking.id)).status).toBe(409);
  expect(await state(booking)).toEqual({ status: "CANCELLED", availableSeats: 10 });
});

test("rejects cancellation by a different user without modifying state", async () => {
  const booking = await confirmedBooking();
  expect((await cancel(booking.id, other.authorization)).status).toBe(403);
  expect(await state(booking)).toEqual({ status: "CONFIRMED", availableSeats: 8 });
});

test("rejects cancellation after the event starts without modifying state", async () => {
  const booking = await confirmedBooking();
  await data.pool.query('UPDATE "Event" SET "dateTime" = $1 WHERE id = $2', [futureDate(-1), booking.eventId]);
  expect((await cancel(booking.id)).status).toBe(409);
  expect(await state(booking)).toEqual({ status: "CONFIRMED", availableSeats: 8 });
});

test("returns a clear error for a missing booking", async () => {
  const result = await cancel(randomUUID());
  expect(result.status).toBe(404);
  expect(result.body).toEqual({ error: "Booking not found." });
});

test("restores seats only once across simultaneous cancellation requests", async () => {
  const booking = await confirmedBooking();
  const results = await Promise.all([cancel(booking.id), cancel(booking.id)]);
  expect(results.map((result) => result.status).sort()).toEqual([200, 409]);
  expect(await state(booking)).toEqual({ status: "CANCELLED", availableSeats: 10 });
});

test("rolls back cancelling the booking if restoration violates a database constraint", async () => {
  const booking = await confirmedBooking();
  await data.pool.query('UPDATE "Event" SET "availableSeats" = 10 WHERE id = $1', [booking.eventId]);
  expect((await cancel(booking.id)).status).toBe(500);
  expect(await state(booking)).toEqual({ status: "CONFIRMED", availableSeats: 10 });
});
