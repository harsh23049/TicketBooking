import { database } from "../../config/database.js";
import { Prisma } from "../../generated/prisma/client.js";
import { HttpError } from "../../middleware/errors.js";

async function lockEvent(transaction: Prisma.TransactionClient, id: string) {
  const [event] = await transaction.$queryRaw<{ id: string }[]>`
    SELECT id FROM "Event" WHERE id = ${id}::uuid FOR UPDATE
  `;
  if (!event) throw new HttpError(404, "Event not found.");
}

export function bookEvent(eventId: string, userId: string, tickets: number) {
  return database().$transaction(async (transaction) => {
    // Lock first so the time check runs after any competing event write.
    await lockEvent(transaction, eventId);
    const [event] = await transaction.$queryRaw<{ price: string; bookedAt: Date }[]>`
      UPDATE "Event"
      SET "availableSeats" = "availableSeats" - ${tickets}::integer,
          "updatedAt" = clock_timestamp()
      WHERE id = ${eventId}::uuid
        AND "dateTime" > clock_timestamp()
        AND "availableSeats" >= ${tickets}::integer
      RETURNING "ticketPrice"::text AS price, clock_timestamp() AS "bookedAt"
    `;
    if (!event) {
      const [state] = await transaction.$queryRaw<{ started: boolean }[]>`
        SELECT "dateTime" <= clock_timestamp() AS started FROM "Event" WHERE id = ${eventId}::uuid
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
