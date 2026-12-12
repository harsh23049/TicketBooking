import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { login, register } from "./auth.service.js";
import { loginInput, registrationInput } from "./auth.validation.js";

export const authRouter = Router();

authRouter.post("/register", async (request, response) => {
  const user = await register(registrationInput.parse(request.body));
  response.status(201).json({ user });
});

authRouter.post("/login", async (request, response) => {
  response.json(await login(loginInput.parse(request.body)));
});

authRouter.get("/me", authenticate, (request, response) => {
  response.json({ user: request.user });
});
