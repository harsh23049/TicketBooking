import type { RequestHandler } from "express";
import { verifyToken } from "../config/auth.js";
import { database } from "../config/database.js";
import { publicUser } from "../modules/auth/auth.service.js";
import { HttpError } from "./errors.js";

declare global {
  namespace Express {
    interface Request {
      user?: { id: string; name: string; email: string; role: "USER" | "ADMIN" };
    }
  }
}

export const authenticate: RequestHandler = async (request, _response, next) => {
  const token = request.get("Authorization")?.match(/^Bearer ([^\s]+)$/i)?.[1];
  const id = token && verifyToken(token);
  if (!id) throw new HttpError(401, "Sign in with a valid session.");
  const user = await database().user.findUnique({ where: { id }, select: publicUser });
  if (!user) throw new HttpError(401, "Sign in with a valid session.");
  request.user = user;
  next();
};

export const requireAdmin: RequestHandler = (request, _response, next) => {
  if (request.user?.role !== "ADMIN") throw new HttpError(403, "Administrator access is required.");
  next();
};
