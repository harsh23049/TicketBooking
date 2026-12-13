import { database } from "../src/config/database.js";
import { isDatabaseError } from "../src/middleware/errors.js";
import { administratorData, readAdminInput } from "./setup-data.js";

const input = readAdminInput(process.env);
if (!input.success) {
  console.error("Set valid ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD values.");
  process.exitCode = 1;
} else {
  const client = database();
  try {
    await client.user.create({ data: await administratorData(input.data) });
    console.log("Administrator created.");
  } catch (error) {
    console.error(isDatabaseError(error, "P2002") ? "Email already belongs to an account." : "Administrator creation failed.");
    process.exitCode = 1;
  } finally {
    await client.$disconnect();
  }
}
