import { z } from "zod";

export const MAX_SEATS = 1_000_000;
export const seatCount = z.number().int().min(1).max(MAX_SEATS);
export const entityId = z.uuid();
export const money = z.union([z.string(), z.number()])
  .transform(String)
  .pipe(z.string().regex(/^\d{1,10}(\.\d{1,2})?$/, "Use a nonnegative price with up to two decimal places."));
export const timestamp = z.iso.datetime({ offset: true }).transform((date) => new Date(date));

const eventDetails = z.strictObject({
  eventCode: z.string().trim().min(2).max(50).regex(/^[a-zA-Z0-9_-]+$/).toUpperCase(),
  name: z.string().trim().min(1).max(160),
  venue: z.string().trim().min(1).max(160),
  category: z.string().trim().min(1).max(80),
  dateTime: timestamp.refine((date) => date.getTime() > Date.now(), "Event date must be in the future."),
  ticketPrice: money,
});

export const newEvent = eventDetails.extend({ totalSeats: seatCount });
export const eventUpdate = eventDetails.partial().refine(
  (event) => Object.keys(event).length > 0,
  "Provide at least one event field to update.",
);
export const seatIncrease = z.strictObject({ seats: seatCount });

const filterText = z.string().trim().min(1).max(160);
export const eventListQuery = z.strictObject({ scope: z.enum(["upcoming", "all"]).default("upcoming") });
export const eventFilters = z.strictObject({
  name: filterText.optional(),
  venue: filterText.optional(),
  category: filterText.optional(),
  dateFrom: timestamp.optional(),
  dateTo: timestamp.optional(),
  minPrice: money.optional(),
  maxPrice: money.optional(),
}).refine(
  ({ dateFrom, dateTo }) => !dateFrom || !dateTo || dateFrom <= dateTo,
  "The start date must be on or before the end date.",
).refine(
  ({ minPrice, maxPrice }) => minPrice === undefined || maxPrice === undefined || Number(minPrice) <= Number(maxPrice),
  "Minimum price must be at most maximum price.",
);
