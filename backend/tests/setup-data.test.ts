import { randomUUID } from "node:crypto";
import { compare } from "bcrypt";
import { expect, test, vi } from "vitest";
import type { Prisma } from "../src/generated/prisma/client.js";
import { demoEventRows, provisionAdministrator, readAdminInput, seedDemoEvents } from "../scripts/setup-data.js";

const credential = readAdminInput({
  ADMIN_NAME: "Fixture Administrator",
  ADMIN_EMAIL: "  FIXTURE@example.test  ",
  ADMIN_PASSWORD: randomUUID(),
}).data!;

function accounts(role?: "ADMIN" | "USER") {
  const existing = role ? { role } : null;
  const user = {
    // The database rejects a duplicate email on the legacy create path.
    create: vi.fn(async () => {
      if (existing) throw new Error("Duplicate email");
    }),
    createMany: vi.fn(async (_options: { data: { passwordHash: string } }) => ({ count: existing ? 0 : 1 })),
    findUnique: vi.fn(async () => existing),
  };
  return { user, client: { user } as unknown as Pick<Prisma.TransactionClient, "user"> };
}

test("provisions with a normalized email and the existing bcrypt cost", async () => {
  const { client, user } = accounts();
  expect(await provisionAdministrator(client, credential)).toBe("created");
  expect(user.createMany).toHaveBeenCalledWith({
    data: {
      name: credential.name,
      email: "fixture@example.test",
      role: "ADMIN",
      passwordHash: expect.stringMatching(/^\$2[aby]\$12\$/),
    },
    skipDuplicates: true,
  });
  const [{ data }] = user.createMany.mock.calls[0];
  expect(await compare(credential.password, data.passwordHash)).toBe(true);
});

test("reports an existing administrator without overwriting its profile or password", async () => {
  const { client, user } = accounts("ADMIN");
  expect(await provisionAdministrator(client, credential)).toBe("existing");
  expect(user.create).not.toHaveBeenCalled();
  expect(user.findUnique).toHaveBeenCalledWith({
    where: { email: "fixture@example.test" },
    select: { role: true },
  });
});

test("stops if a regular account already owns the requested email", async () => {
  const { client } = accounts("USER");
  await expect(provisionAdministrator(client, credential)).rejects.toThrow("A regular account already uses ADMIN_EMAIL.");
});

test("plans ten distinct future events with valid prices and inventory", () => {
  const now = new Date("2026-12-13T12:00:00Z");
  const events = demoEventRows("production", now);
  expect(events).toHaveLength(10);
  expect(new Set(events.map(({ eventCode }) => eventCode)).size).toBe(10);
  expect(new Set(events.map(({ category }) => category)).size).toBe(10);
  for (const event of events) {
    expect(event.dateTime.getTime()).toBeGreaterThan(now.getTime());
    expect(event.venue).toBeTruthy();
    expect(Number(event.ticketPrice)).toBeGreaterThan(0);
    expect(event.availableSeats).toBe(event.totalSeats);
    expect(event.totalSeats).toBeGreaterThan(0);
  }
  expect(demoEventRows("development", now)).toHaveLength(6);
});

test("seeding uses insert-only semantics and reports already-present codes", async () => {
  const createMany = vi.fn(async () => ({ count: 0 }));
  const client = { event: { createMany } } as unknown as Pick<Prisma.TransactionClient, "event">;
  expect(await seedDemoEvents(client, "production")).toEqual({ created: 0, existing: 10 });
  expect(createMany).toHaveBeenCalledWith({ data: expect.any(Array), skipDuplicates: true });
});
