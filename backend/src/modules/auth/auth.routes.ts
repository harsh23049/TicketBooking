import { Router } from "express";
import { register } from "./auth.service.js";
import { registrationInput } from "./auth.validation.js";

export const authRouter = Router();

authRouter.post("/register", async (request, response) => {
  const user = await register(registrationInput.parse(request.body));
  response.status(201).json({ user });
});
