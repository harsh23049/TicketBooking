import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { entityId } from "../events/event.validation.js";
import { bookingHistory, cancelBooking } from "./booking.service.js";

export const bookingRouter = Router();

bookingRouter.use(authenticate);

bookingRouter.get("/me", async (request, response) => {
  response.json({ bookings: await bookingHistory(request.user!.id) });
});

bookingRouter.post("/:id/cancel", async (request, response) => {
  const booking = await cancelBooking(entityId.parse(request.params.id), request.user!.id);
  response.json({ booking });
});
