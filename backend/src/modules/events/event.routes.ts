import { Router } from "express";
import { authenticate, requireAdmin } from "../../middleware/auth.js";
import { addSeats, createEvent, deleteEvent, updateEvent } from "./event.service.js";
import { entityId, eventUpdate, newEvent, seatIncrease } from "./event.validation.js";

export const eventRouter = Router();

eventRouter.use(authenticate);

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
