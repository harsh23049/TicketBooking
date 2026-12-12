import { expect, test } from "vitest";
import { bookable, cancellable, dateBoundary } from "./format.js";

const now = Date.parse("2026-12-12T12:00:00Z");
const dateTime = "2026-12-12T12:01:00Z";

test("booking requires available seats and a future start", () => {
  expect(bookable({ dateTime, availableSeats: 1 }, now)).toBe(true);
  expect(bookable({ dateTime, availableSeats: 0 }, now)).toBe(false);
  expect(bookable({ dateTime, availableSeats: 1 }, Date.parse(dateTime))).toBe(false);
});

test("only confirmed bookings are cancellable before the event starts", () => {
  expect(cancellable({ status: "CONFIRMED", event: { dateTime } }, now)).toBe(true);
  expect(cancellable({ status: "CANCELLED", event: { dateTime } }, now)).toBe(false);
  expect(cancellable({ status: "CONFIRMED", event: { dateTime } }, Date.parse(dateTime))).toBe(false);
});

test("date filter bounds include the full selected local day", () => {
  const lower = new Date(dateBoundary("2026-12-12", false));
  const upper = new Date(dateBoundary("2026-12-12", true));
  expect([lower.getDate(), lower.getHours()]).toEqual([12, 0]);
  expect([upper.getDate(), upper.getHours(), upper.getMilliseconds()]).toEqual([12, 23, 999]);
});
