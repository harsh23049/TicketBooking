import { hash } from "bcrypt";
import { database } from "../../config/database.js";
import { HttpError, isDatabaseError } from "../../middleware/errors.js";

const publicUser = { id: true, name: true, email: true, role: true } as const;

export async function register(input: { name: string; email: string; password: string }) {
  const passwordHash = await hash(input.password, 12);
  try {
    return await database().user.create({
      data: { name: input.name, email: input.email, passwordHash },
      select: publicUser,
    });
  } catch (error) {
    if (isDatabaseError(error, "P2002")) throw new HttpError(409, "Email is already registered.");
    throw error;
  }
}
