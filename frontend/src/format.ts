import type { Booking, EventRecord } from "./api.js";

const integerFormat = new Intl.NumberFormat("en-IN");
const dateTime = new Intl.DateTimeFormat("en-IN", {
  day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit",
});

export function money(value: string, quantity = 1) {
  const [whole, fraction = ""] = value.split(".");
  const minorUnits = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  const amount = minorUnits * BigInt(quantity);
  return `₹${integerFormat.format(amount / 100n)}.${(amount % 100n).toString().padStart(2, "0")}`;
}
export const when = (value: string) => dateTime.format(new Date(value));

export function bookable(event: Pick<EventRecord, "dateTime" | "availableSeats">, now = Date.now()) {
  return event.availableSeats > 0 && Date.parse(event.dateTime) > now;
}

export function cancellable(
  booking: { status: Booking["status"]; event: Pick<EventRecord, "dateTime"> },
  now = Date.now(),
) {
  return booking.status === "CONFIRMED" && Date.parse(booking.event.dateTime) > now;
}

export function dateBoundary(value: string, endOfDay: boolean) {
  return new Date(`${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}`).toISOString();
}
