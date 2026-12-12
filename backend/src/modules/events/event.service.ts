import type { z } from "zod";
import { database } from "../../config/database.js";
import { HttpError, isDatabaseError } from "../../middleware/errors.js";
import { MAX_SEATS, type newEvent, type eventUpdate, type eventFilters } from "./event.validation.js";

function handleEventWriteError(error: unknown): never {
  if (isDatabaseError(error, "P2002")) throw new HttpError(409, "Event code already exists.");
  if (isDatabaseError(error, "P2025")) throw new HttpError(404, "Event not found.");
  if (isDatabaseError(error, "P2003")) throw new HttpError(409, "Events with bookings cannot be deleted.");
  throw error;
}

export async function createEvent(input: z.output<typeof newEvent>) {
  try {
    return await database().event.create({ data: { ...input, availableSeats: input.totalSeats } });
  } catch (error) {
    handleEventWriteError(error);
  }
}

export async function updateEvent(id: string, input: z.output<typeof eventUpdate>) {
  try {
    return await database().event.update({ where: { id }, data: input });
  } catch (error) {
    handleEventWriteError(error);
  }
}

export async function deleteEvent(id: string) {
  try {
    await database().event.delete({ where: { id } });
  } catch (error) {
    handleEventWriteError(error);
  }
}

export async function addSeats(id: string, seats: number) {
  const [event] = await database().event.updateManyAndReturn({
    where: { id, totalSeats: { lte: MAX_SEATS - seats } },
    data: { totalSeats: { increment: seats }, availableSeats: { increment: seats } },
  });
  if (event) return event;
  if (!await database().event.findUnique({ where: { id }, select: { id: true } })) {
    throw new HttpError(404, "Event not found.");
  }
  throw new HttpError(409, "Event capacity limit would be exceeded.");
}

export function listEvents(all: boolean) {
  return database().event.findMany({
    where: all ? {} : { dateTime: { gt: new Date() } },
    orderBy: [{ dateTime: "asc" }, { id: "asc" }],
  });
}

function containsLiteral(value: string | undefined) {
  return value === undefined ? undefined : {
    contains: value.replace(/[\\%_]/g, "\\$&"),
    mode: "insensitive" as const,
  };
}

export function searchEvents(filters: z.output<typeof eventFilters>) {
  return database().event.findMany({
    where: {
      name: containsLiteral(filters.name),
      venue: containsLiteral(filters.venue),
      category: filters.category ? { equals: filters.category, mode: "insensitive" } : undefined,
      dateTime: { gt: new Date(), gte: filters.dateFrom, lte: filters.dateTo },
      ticketPrice: { gte: filters.minPrice, lte: filters.maxPrice },
    },
    orderBy: [{ dateTime: "asc" }, { id: "asc" }],
  });
}
