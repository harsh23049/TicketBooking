import { hash } from "bcrypt";
import { database } from "../src/config/database.js";
import { registrationInput } from "../src/modules/auth/auth.validation.js";
import { isDatabaseError } from "../src/middleware/errors.js";

const input = registrationInput.safeParse({
  name: process.env.ADMIN_NAME,
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_PASSWORD,
});
if (!input.success) {
  console.error("Set valid ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD values.");
  process.exitCode = 1;
} else {
  const client = database();
  try {
    const { name, email, password } = input.data;
    await client.user.create({
      data: { name, email, passwordHash: await hash(password, 12), role: "ADMIN" },
    });
    console.log("Administrator created.");
  } catch (error) {
    console.error(isDatabaseError(error, "P2002") ? "Email already belongs to an account." : "Administrator creation failed.");
    process.exitCode = 1;
  } finally {
    await client.$disconnect();
  }
}
