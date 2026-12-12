import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { Prisma } from "../generated/prisma/client.js";

export class HttpError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export function isDatabaseError(error: unknown, code: string) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

export const handleError: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof ZodError) {
    response.status(400).json({ error: error.issues[0]?.message ?? "Invalid input." });
  } else if (error instanceof HttpError) {
    response.status(error.status).json({ error: error.message });
  } else if (error.type === "entity.parse.failed") {
    response.status(400).json({ error: "Malformed JSON." });
  } else if (error.type === "entity.too.large") {
    response.status(413).json({ error: "Request body is too large." });
  } else {
    console.error("Unhandled API error", error instanceof Error ? error.name : "Unknown");
    response.status(500).json({ error: "An unexpected error occurred." });
  }
};
