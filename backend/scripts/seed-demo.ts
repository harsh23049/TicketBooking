import { database } from "../src/config/database.js";
import { seedDemoEvents } from "./setup-data.js";

const client = database();
try {
  const { created } = await seedDemoEvents(client, "development");
  console.log(`Created ${created} demo events.`);
} finally {
  await client.$disconnect();
}
