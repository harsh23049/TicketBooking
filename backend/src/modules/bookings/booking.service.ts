import { database, databaseSchema } from "../../config/database.js";
import { Prisma } from "../../generated/prisma/client.js";
import { HttpError } from "../../middleware/errors.js";

async function lockEvent(transaction: Prisma.TransactionClient, id: string) {
  const [event] = await transaction.$queryRaw<{ id: string }[]>`
    SELECT id FROM ${Prisma.raw(databaseSchema())}."Event" WHERE id = ${id}::uuid FOR UPDATE
  `;
  if (!event) throw new HttpError(404, "Event not found.");
}

export function bookEvent(eventId: string, userId: string, tickets: number) {
  return database().$transaction(async (transaction) => {
    // Lock first so the time check runs after any competing event write.
    await lockEvent(transaction, eventId);
    const { _sum } = await transaction.booking.aggregate({
      where: { eventId, userId, status: "CONFIRMED" },
      _sum: { tickets: true },
    });
    if ((_sum.tickets ?? 0) + tickets > 5) {
      throw new HttpError(409, "You can book at most 5 tickets per event.");
    }

    const [event] = await transaction.$queryRaw<{ price: string; bookedAt: Date }[]>`
      UPDATE ${Prisma.raw(databaseSchema())}."Event"
      SET "availableSeats" = "availableSeats" - ${tickets}::integer,
          "updatedAt" = clock_timestamp()
      WHERE id = ${eventId}::uuid
        AND "dateTime" > clock_timestamp()
        AND "availableSeats" >= ${tickets}::integer
      RETURNING "ticketPrice"::text AS price, clock_timestamp() AS "bookedAt"
    `;
    if (!event) {
      const [state] = await transaction.$queryRaw<{ started: boolean }[]>`
        SELECT "dateTime" <= clock_timestamp() AS started FROM ${Prisma.raw(databaseSchema())}."Event" WHERE id = ${eventId}::uuid
      `;
      throw new HttpError(409, state.started ? "This event has already started." : "There are not enough seats available.");
    }
    return transaction.booking.create({
      data: {
        eventId,
        userId,
        tickets,
        bookedAt: event.bookedAt,
        totalPrice: new Prisma.Decimal(event.price).mul(tickets),
      },
    });
  });
}

export function bookingHistory(userId: string) {
  return database().booking.findMany({
    where: { userId },
    include: { event: true },
    orderBy: [{ bookedAt: "desc" }, { id: "desc" }],
  });
}

export function cancelBooking(id: string, userId: string) {
  return database().$transaction(async (transaction) => {
    const booking = await transaction.booking.findUnique({ where: { id } });
    if (!booking) throw new HttpError(404, "Booking not found.");
    if (booking.userId !== userId) throw new HttpError(403, "Only the booking owner can cancel it.");

    // Keep the lock order consistent with booking and serialize event edits.
    await lockEvent(transaction, booking.eventId);
    const [cancelled] = await transaction.$queryRaw<{ tickets: number }[]>`
      UPDATE ${Prisma.raw(databaseSchema())}."Booking" b
      SET status = 'CANCELLED', "cancelledAt" = clock_timestamp()
      FROM ${Prisma.raw(databaseSchema())}."Event" e
      WHERE b.id = ${id}::uuid AND b."userId" = ${userId}::uuid
        AND b.status = 'CONFIRMED'
        AND e.id = b."eventId" AND e."dateTime" > clock_timestamp()
      RETURNING b.tickets
    `;
    if (!cancelled) {
      const current = await transaction.booking.findUniqueOrThrow({ where: { id }, select: { status: true } });
      throw new HttpError(409, current.status === "CANCELLED"
        ? "This booking is already cancelled."
        : "Cancellation is closed because the event has started.");
    }
    await transaction.event.update({
      where: { id: booking.eventId },
      data: { availableSeats: { increment: cancelled.tickets } },
    });
    return transaction.booking.findUniqueOrThrow({ where: { id } });
  });
}
