import { hash } from "bcrypt";
import type { z } from "zod";
import type { Prisma } from "../src/generated/prisma/client.js";
import { registrationInput } from "../src/modules/auth/auth.validation.js";

type AdminInput = z.output<typeof registrationInput>;

const developmentEvents = [
  { eventCode: "DEMO-JAZZ", name: "Blue Hour Jazz", venue: "The Piano Man, New Delhi", category: "Music", price: "950", seats: 80 },
  { eventCode: "DEMO-FILM", name: "Stories After Dark", venue: "NCPA, Mumbai", category: "Film", price: "550", seats: 120 },
  { eventCode: "DEMO-DESIGN", name: "Design in Motion", venue: "Bangalore International Centre", category: "Workshop", price: "1250", seats: 40 },
  { eventCode: "DEMO-COMEDY", name: "The Friday Laugh Club", venue: "The Habitat, Mumbai", category: "Comedy", price: "650", seats: 65 },
  { eventCode: "DEMO-THEATRE", name: "An Evening on Stage", venue: "Prithvi Theatre, Mumbai", category: "Theatre", price: "850", seats: 70 },
  { eventCode: "DEMO-SPORT", name: "City Five-a-Side", venue: "Kicks on Grass, Bengaluru", category: "Sports", price: "400", seats: 100 },
];

export function readAdminInput(environment: Readonly<Record<string, string | undefined>>) {
  return registrationInput.safeParse({
    name: environment.ADMIN_NAME,
    email: environment.ADMIN_EMAIL,
    password: environment.ADMIN_PASSWORD,
  });
}

export async function administratorData({ name, email, password }: AdminInput) {
  return { name, email, passwordHash: await hash(password, 12), role: "ADMIN" as const };
}

export async function provisionAdministrator(client: Pick<Prisma.TransactionClient, "user">, input: AdminInput) {
  await client.user.create({ data: await administratorData(input) });
  return "created" as const;
}

export function demoEventRows(_catalog: "development" | "production", now = new Date()) {
  return developmentEvents.map(({ price, seats, ...event }, index) => ({
    ...event,
    dateTime: new Date(now.getTime() + (index + 1) * 7 * 86_400_000),
    ticketPrice: price,
    totalSeats: seats,
    availableSeats: seats,
  }));
}

export async function seedDemoEvents(
  client: Pick<Prisma.TransactionClient, "event">,
  catalog: "development" | "production",
) {
  const events = demoEventRows(catalog);
  const { count } = await client.event.createMany({ data: events, skipDuplicates: true });
  return { created: count, existing: events.length - count };
}
