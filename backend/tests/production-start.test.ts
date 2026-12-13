import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { cpSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";

const host = "ep-fixture-app.ap-southeast-1.aws.neon.tech";
const origin = "https://ticketbooking-fixture.vercel.app";

let fixture: string | undefined;

beforeAll(() => {
  fixture = mkdtempSync(join(tmpdir(), "ticketbooking-start-"));
  cpSync("src", join(fixture, "src"), { recursive: true });
  for (const file of ["package.json", "tsconfig.json", "tsconfig.build.json"]) {
    cpSync(file, join(fixture, file));
  }
  symlinkSync(resolve("node_modules"), join(fixture, "node_modules"), "dir");
  execFileSync(process.execPath, [resolve("node_modules/typescript/bin/tsc"), "-p", "tsconfig.build.json"], {
    cwd: fixture,
  });
});

afterAll(() => {
  if (fixture) rmSync(fixture, { recursive: true, force: true });
});

async function availablePort() {
  const listener = createServer().listen(0, "127.0.0.1");
  await once(listener, "listening");
  const address = listener.address();
  if (!address || typeof address === "string") throw new Error("Could not reserve a test port.");
  await new Promise<void>((done, reject) => listener.close((error) => error ? reject(error) : done()));
  return address.port;
}

async function withProductionProcess(
  overrides: Record<string, string>,
  verify: (child: ChildProcess, output: Promise<string>, port: number) => Promise<void>,
) {
  const port = await availablePort();
  let child: ChildProcess | undefined;
  try {
    child = spawn("npm", ["start"], {
      cwd: fixture,
      detached: true,
      env: {
        PATH: dirname(process.execPath) + delimiter + (process.env.PATH ?? ""),
        DATABASE_URL: `postgresql://fixture:fake@${host.replace(".", "-pooler.")}/ticketbooking_prod?sslmode=require`,
        NEON_DIRECT_HOST: host,
        JWT_SECRET: "test-only-hosted-startup-signing-key",
        FRONTEND_ORIGIN: origin,
        PORT: String(port),
        ...overrides,
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let messages = "";
    const output = new Promise<string>((done, reject) => {
      const collect = (chunk: Buffer) => {
        messages += chunk.toString();
        if (messages.includes("TicketBooking API listening")) done(messages);
      };
      child?.stdout?.on("data", collect);
      child?.stderr?.on("data", collect);
      child?.once("error", reject);
      child?.once("close", () => done(messages));
      AbortSignal.timeout(6_000).addEventListener("abort", () => reject(new Error("npm start did not bind or exit.")), { once: true });
    });
    await verify(child, output, port);
  } finally {
    if (child && child.exitCode === null && child.signalCode === null) {
      const closed = once(child, "close");
      if (process.platform === "win32" || !child.pid) child.kill();
      else process.kill(-child.pid, "SIGTERM");
      await closed;
    }
  }
}

test("npm start uses hosted environment variables and applies the exact browser origin", async () => {
  await withProductionProcess({}, async (_child, output, port) => {
    expect(await output).toContain(`0.0.0.0:${port}`);
    const root = `http://127.0.0.1:${port}`;
    const health = await fetch(root + "/api/health", { headers: { Origin: origin } });
    expect(health.status).toBe(200);
    expect(await health.json()).toEqual({ status: "ok" });
    expect(health.headers.get("access-control-allow-origin")).toBe(origin);

    const preflight = await fetch(root + "/api/events", {
      method: "OPTIONS",
      headers: { Origin: origin, "Access-Control-Request-Method": "GET", "Access-Control-Request-Headers": "authorization" },
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-headers")).toContain("authorization");

    const blocked = await fetch(root + "/api/health", { headers: { Origin: "https://another-fixture.vercel.app" } });
    expect(blocked.headers.get("access-control-allow-origin")).toBeNull();
    await blocked.text();
  });
}, 10000);

test("starts with browser CORS disabled until a frontend origin is configured", async () => {
  await withProductionProcess({ FRONTEND_ORIGIN: "" }, async (_child, output, port) => {
    expect(await output).toContain(`0.0.0.0:${port}`);
    const response = await fetch(`http://127.0.0.1:${port}/api/health`, {
      headers: { Origin: "http://localhost:5173" },
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBeNull();
    await response.text();
  });
}, 10000);

test("stops before serving requests when the JWT secret is too short", async () => {
  await withProductionProcess({ JWT_SECRET: "too-short" }, async (child, output) => {
    expect(await output).toContain("Set JWT_SECRET to at least 32 bytes");
    expect(child.exitCode).toBe(1);
  });
}, 10000);

test("rejects a frontend URL with a path in place of an origin", async () => {
  await withProductionProcess({ FRONTEND_ORIGIN: origin + "/events" }, async (child, output) => {
    expect(await output).toContain("FRONTEND_ORIGIN must be a single HTTP(S) origin");
    expect(child.exitCode).toBe(1);
  });
}, 10000);
