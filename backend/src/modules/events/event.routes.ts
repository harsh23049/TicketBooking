import { z } from "zod";
import { bookEvent } from "../bookings/booking.service.js";
import { Router } from "express";
import { HttpError } from "../../middleware/errors.js";
import { authenticate, requireAdmin } from "../../middleware/auth.js";
import { addSeats, createEvent, deleteEvent, listEvents, searchEvents, updateEvent } from "./event.service.js";
import { entityId, eventFilters, eventListQuery, eventUpdate, newEvent, seatCount, seatIncrease } from "./event.validation.js";

export const eventRouter = Router();

eventRouter.use(authenticate);

eventRouter.get("/", async (request, response) => {
  const { scope } = eventListQuery.parse(request.query);
  if (scope === "all" && request.user?.role !== "ADMIN") {
    throw new HttpError(403, "Administrator access is required.");
  }
  response.json({ events: await listEvents(scope === "all") });
});

eventRouter.get("/search", async (request, response) => {
  response.json({ events: await searchEvents(eventFilters.parse(request.query)) });
});

eventRouter.post("/", requireAdmin, async (request, response) => {
  const event = await createEvent(newEvent.parse(request.body));
  response.status(201).json({ event });
});

eventRouter.put("/:id", requireAdmin, async (request, response) => {
  const event = await updateEvent(entityId.parse(request.params.id), eventUpdate.parse(request.body));
  response.json({ event });
});

eventRouter.delete("/:id", requireAdmin, async (request, response) => {
  await deleteEvent(entityId.parse(request.params.id));
  response.status(204).end();
});

eventRouter.post("/:id/add-seats", requireAdmin, async (request, response) => {
  const event = await addSeats(entityId.parse(request.params.id), seatIncrease.parse(request.body).seats);
  response.json({ event });
});

const bookingInput = z.strictObject({ tickets: seatCount });

eventRouter.post("/:id/book", async (request, response) => {
  const { tickets } = bookingInput.parse(request.body);
  const booking = await bookEvent(entityId.parse(request.params.id), request.user!.id, tickets);
  response.status(201).json({ booking });
});
