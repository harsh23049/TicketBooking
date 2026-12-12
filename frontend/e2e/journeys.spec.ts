import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";

const runId = process.env.E2E_RUN_ID;
const password = process.env.E2E_PASSWORD!;
const eventCode = `E2E-${runId}-ADMIN`;
const eventName = "City Design Night";

async function capture(page: Page, name: string) {
  if (process.env.CAPTURE_SCREENSHOTS === "1") {
    await page.screenshot({ path: fileURLToPath(new URL(`../../screenshots/${name}.png`, import.meta.url)), fullPage: true });
  }
}

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Find your next event." })).toBeVisible();
}

test("customer registers, signs in, filters, books, cancels, and sees restored inventory", async ({ page }) => {
  const email = `customer-${runId}@example.test`;
  await page.goto("/bookings");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.getByRole("link", { name: "Create an account" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Browser Customer");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("status")).toHaveText("Account created. You can sign in now.");
  await login(page, email);

  const jazz = page.getByRole("article").filter({ hasText: "Blue Hour Jazz" });
  const film = page.getByRole("article").filter({ hasText: "Stories After Dark" });
  await expect(film.getByRole("button", { name: "Sold out" })).toBeDisabled();
  await capture(page, "events-desktop");
  await page.getByLabel("Event name").fill("Jazz");
  await page.getByLabel("Venue").fill("New Delhi");
  await page.getByText("Date and price filters").click();
  await page.getByLabel("Minimum price").fill("900");
  await page.getByLabel("Maximum price").fill("1000");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByRole("heading", { name: "Search results" })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(1);
  await jazz.getByRole("button", { name: "Book", exact: true }).click();
  const booking = page.getByRole("dialog", { name: "Confirm your booking" });
  await page.keyboard.press("Escape");
  await expect(booking).toHaveCount(0);
  await jazz.getByRole("button", { name: "Book", exact: true }).click();
  await booking.getByLabel("Ticket quantity").fill("2");
  await expect(booking.getByText("₹1,900.00")).toBeVisible();
  await booking.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Booking confirmed" })).toBeVisible();
  await expect(jazz.getByText("8 seats available")).toBeVisible();

  await page.getByRole("link", { name: "My Bookings" }).click();
  const booked = page.getByRole("article").filter({ hasText: "Blue Hour Jazz" });
  await expect(booked.getByText("Confirmed", { exact: true })).toBeVisible();
  await capture(page, "my-bookings");
  await booked.getByRole("button", { name: "Cancel booking" }).click();
  await page.getByRole("button", { name: "Confirm cancellation" }).click();
  await expect(booked.getByText("Cancelled", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Explore" }).click();
  await expect(jazz.getByText("10 seats available")).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(film).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await capture(page, "events-mobile");
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Administrator access required" })).toBeVisible();
  await page.evaluate(() => sessionStorage.setItem("ticketbooking.session", "invalid-test-token"));
  await page.goto("/bookings");
  await expect(page.getByText("Your session expired. Sign in again.")).toBeVisible();
});

test("administrator creates, edits, adds capacity, and deletes an eligible event", async ({ page }) => {
  await login(page, `admin-${runId}@example.test`);
  await page.getByRole("link", { name: "Manage events" }).click();
  await page.getByRole("button", { name: "Create event" }).click();
  const editor = page.getByRole("dialog", { name: "Create event" });
  await editor.getByLabel("Event name").fill(eventName);
  await editor.getByLabel("Event code").fill(eventCode);
  await editor.getByLabel("Venue").fill("Museum Hall");
  await editor.getByLabel("Category").fill("Workshop");
  await editor.getByLabel("Local date and time").fill(new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 16));
  await editor.getByLabel("Ticket price").fill("500");
  await editor.getByLabel("Initial capacity").fill("8");
  await editor.getByRole("button", { name: "Create event" }).click();
  const row = page.getByRole("article").filter({ hasText: eventCode.toUpperCase() });
  await expect(row.getByText("8 / 8")).toBeVisible();

  await row.getByRole("button", { name: "Edit" }).click();
  await page.getByRole("dialog", { name: "Edit event" }).getByLabel("Event name").fill(eventName + " Live");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(row.getByRole("heading", { name: eventName + " Live" })).toBeVisible();
  await row.getByRole("button", { name: "Add seats" }).click();
  const seats = page.getByRole("dialog", { name: "Add seats" });
  await seats.getByLabel("Seats to add").fill("4");
  await seats.getByRole("button", { name: "Add seats" }).click();
  await expect(row.getByText("12 / 12")).toBeVisible();
  await capture(page, "admin-events");
  await page.getByRole("link", { name: "Explore" }).click();
  await expect(page.getByRole("heading", { name: eventName + " Live" })).toBeVisible();
  await page.getByRole("link", { name: "Manage events" }).click();
  await row.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog", { name: "Delete event?" }).getByRole("button", { name: "Delete event" }).click();
  await expect(page.getByText("Event deleted.")).toBeVisible();
  await expect(row).toHaveCount(0);
});
