import cors from "cors";
import express from "express";
import { handleError } from "./middleware/errors.js";
import { authRouter } from "./modules/auth/auth.routes.js";

import { bookingRouter } from "./modules/bookings/booking.routes.js";
import { eventRouter } from "./modules/events/event.routes.js";

export const app = express();

const frontendOrigin = process.env.FRONTEND_ORIGIN ??
  (process.env.NODE_ENV === "production" ? undefined : "http://localhost:5173");
app.use(cors({
  origin: (origin, callback) => callback(null, Boolean(frontendOrigin && origin === frontendOrigin)),
}));
app.use(express.json());

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok" });
});

app.use("/api/auth", authRouter);
app.use("/api/events", eventRouter);
app.use("/api/bookings", bookingRouter);
app.use((_request, response) => {
  response.status(404).json({ error: "Route not found." });
});
app.use(handleError);
