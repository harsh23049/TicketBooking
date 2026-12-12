import { compare, hash } from "bcrypt";
import { issueToken } from "../../config/auth.js";
import { database } from "../../config/database.js";
import { HttpError, isDatabaseError } from "../../middleware/errors.js";

export const publicUser = { id: true, name: true, email: true, role: true } as const;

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

// Keep password comparison work comparable for known and unknown email addresses.
const placeholderHash = hash("placeholder-for-unknown-account", 12);

export async function login(input: { email: string; password: string }) {
  const account = await database().user.findUnique({
    where: { email: input.email },
    select: { ...publicUser, passwordHash: true },
  });
  const matches = await compare(input.password, account?.passwordHash ?? await placeholderHash);
  if (!account || !matches) throw new HttpError(401, "Invalid email or password.");
  const { passwordHash: _, ...user } = account;
  return { user, token: issueToken(user.id) };
}
