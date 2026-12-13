import { hash } from "bcrypt";
import type { z } from "zod";
import { PRODUCTION_DATABASE, ProductionConfigError } from "../src/config/production.js";
import type { Prisma, PrismaClient } from "../src/generated/prisma/client.js";
import { registrationInput } from "../src/modules/auth/auth.validation.js";

type AdminInput = z.output<typeof registrationInput>;

const developmentEvents = [
  { eventCode: "DEMO-JAZZ", name: "Blue Hour Jazz", venue: "The Piano Man, New Delhi", category: "Music", price: "950", seats: 80, startTime: "19:30" },
  { eventCode: "DEMO-FILM", name: "Stories After Dark", venue: "NCPA, Mumbai", category: "Film", price: "550", seats: 120, startTime: "18:00" },
  { eventCode: "DEMO-DESIGN", name: "Design in Motion", venue: "Bangalore International Centre", category: "Workshop", price: "1250", seats: 40, startTime: "11:00" },
  { eventCode: "DEMO-COMEDY", name: "The Friday Laugh Club", venue: "The Habitat, Mumbai", category: "Comedy", price: "650", seats: 65, startTime: "20:00" },
  { eventCode: "DEMO-THEATRE", name: "An Evening on Stage", venue: "Prithvi Theatre, Mumbai", category: "Theatre", price: "850", seats: 70, startTime: "19:00" },
  { eventCode: "DEMO-SPORT", name: "City Five-a-Side", venue: "Kicks on Grass, Bengaluru", category: "Sports", price: "400", seats: 100, startTime: "09:00" },
];

const productionEvents = [
  ...developmentEvents,
  { eventCode: "DEMO-TECH", name: "Bengaluru DevTools Meetup", venue: "NIMHANS Convention Centre, Bengaluru", category: "Technology", price: "799", seats: 180, startTime: "10:00" },
  { eventCode: "DEMO-BOOKS", name: "Chennai Readers' Salon", venue: "Alliance Française of Madras, Chennai", category: "Literature", price: "350", seats: 60, startTime: "16:00" },
  { eventCode: "DEMO-FOOD", name: "Coastal Tasting Trail", venue: "Panaji Community Centre, Goa", category: "Food", price: "1450", seats: 90, startTime: "17:30" },
  { eventCode: "DEMO-ART", name: "Printmakers' Open Studio", venue: "Kerala Lalithakala Akademi Art Gallery, Kochi", category: "Visual Arts", price: "500", seats: 50, startTime: "11:30" },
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
  const { count } = await client.user.createMany({
    data: await administratorData(input),
    skipDuplicates: true,
  });
  if (count === 1) return "created";

  const existing = await client.user.findUnique({ where: { email: input.email }, select: { role: true } });
  if (existing?.role === "ADMIN") return "existing";
  if (existing?.role === "USER") {
    throw new ProductionConfigError("A regular account already uses ADMIN_EMAIL. No data was added.");
  }
  throw new ProductionConfigError("The administrator could not be confirmed. No data was added.");
}

export function demoEventRows(catalog: "development" | "production", now = new Date()) {
  const events = catalog === "production" ? productionEvents : developmentEvents;
  return events.map(({ price, seats, startTime, ...event }, index) => {
    const scheduledDay = new Date(now.getTime() + (index + 1) * 7 * 86_400_000);
    const dateTime = catalog === "production"
      ? new Date(`${scheduledDay.toISOString().slice(0, 10)}T${startTime}:00+05:30`)
      : scheduledDay;
    return { ...event, dateTime, ticketPrice: price, totalSeats: seats, availableSeats: seats };
  });
}

export async function seedDemoEvents(
  client: Pick<Prisma.TransactionClient, "event">,
  catalog: "development" | "production",
) {
  const events = demoEventRows(catalog);
  const { count } = await client.event.createMany({ data: events, skipDuplicates: true });
  return { created: count, existing: events.length - count };
}

export function provisionProductionData(client: PrismaClient, input: AdminInput) {
  return client.$transaction(async (transaction) => {
    const [target] = await transaction.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
    if (target?.name !== PRODUCTION_DATABASE) {
      throw new ProductionConfigError("The database did not report ticketbooking_prod. No data was added.");
    }
    const administrator = await provisionAdministrator(transaction, input);
    const events = await seedDemoEvents(transaction, "production");
    return { administrator, events };
  }, { maxWait: 15_000, timeout: 15_000 });
}
