import { hash } from "bcrypt";
import { testDatabaseUrl } from "../prisma.test.config.js";
import { database } from "../src/config/database.js";

process.env.DATABASE_URL = testDatabaseUrl;
const runId = process.env.E2E_RUN_ID;
const password = process.env.E2E_PASSWORD;
if (!runId || !/^[a-f0-9]{12}$/.test(runId) || !password) throw new Error("Missing browser test configuration.");

const client = database();
const fragment = `E2E-${runId}-`;
const eventFixtures = [
  ["Blue Hour Jazz", "The Piano Man, New Delhi", "Music", "950", 10],
  ["Stories After Dark", "NCPA, Mumbai", "Film", "550", 0],
  ["Design in Motion", "Bangalore International Centre", "Workshop", "1250", 40],
  ["The Friday Laugh Club", "The Habitat, Mumbai", "Comedy", "650", 65],
  ["An Evening on Stage", "Prithvi Theatre, Mumbai", "Theatre", "850", 70],
  ["City Five-a-Side", "Kicks on Grass, Bengaluru", "Sports", "400", 100],
] as const;

await client.user.create({
  data: { name: "Browser admin", email: `admin-${runId}@example.test`, passwordHash: await hash(password, 12), role: "ADMIN" },
});
await client.event.createMany({
  data: eventFixtures.map(([name, venue, category, ticketPrice, availableSeats], index) => ({
    eventCode: fragment + index,
    name,
    venue,
    category,
    ticketPrice,
    availableSeats,
    totalSeats: Math.max(10, availableSeats),
    dateTime: new Date(Date.now() + (index + 1) * 7 * 86_400_000),
  })),
});

const { app } = await import("../src/app.js");
const server = app.listen(3100, "127.0.0.1");

function shutdown() {
  server.close(async () => {
    try {
      const users = { OR: [{ email: `admin-${runId}@example.test` }, { email: `customer-${runId}@example.test` }] };
      await client.$transaction([
        client.booking.deleteMany({ where: { user: users } }),
        client.event.deleteMany({ where: { eventCode: { startsWith: fragment.toUpperCase() } } }),
        client.event.deleteMany({ where: { eventCode: { startsWith: fragment } } }),
        client.user.deleteMany({ where: users }),
      ]);
    } finally {
      await client.$disconnect();
    }
  });
}

process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
