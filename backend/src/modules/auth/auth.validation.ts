import { z } from "zod";

export const emailField = z.string().trim().toLowerCase().pipe(z.email()).refine(
  (email) => email.length <= 254,
  "Email must be 254 characters or fewer.",
);

export const passwordField = z.string().min(8, "Use at least 8 characters.").refine(
  (password) => Buffer.byteLength(password) <= 72,
  "Password must be 72 bytes or fewer.",
);

export const registrationInput = z.object({
  name: z.string().trim().min(1, "Name is required.").max(100),
  email: emailField,
  password: passwordField,
});

export const loginInput = z.object({
  email: emailField,
  password: passwordField,
});
