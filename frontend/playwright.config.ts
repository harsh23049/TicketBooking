import { randomBytes } from "node:crypto";
import { defineConfig } from "@playwright/test";

const runId = process.env.E2E_RUN_ID ?? randomBytes(6).toString("hex");
const password = process.env.E2E_PASSWORD ?? randomBytes(18).toString("hex");
process.env.E2E_RUN_ID = runId;
process.env.E2E_PASSWORD = password;

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:5174",
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    viewport: { width: 1440, height: 1000 },
  },
  webServer: [
    {
      cwd: "../backend",
      command: "node --import tsx scripts/e2e-server.ts",
      env: {
        E2E_RUN_ID: runId,
        E2E_PASSWORD: password,
        JWT_SECRET: randomBytes(32).toString("hex"),
        FRONTEND_ORIGIN: "http://127.0.0.1:5174",
      },
      url: "http://127.0.0.1:3100/api/health",
      gracefulShutdown: { signal: "SIGTERM", timeout: 5_000 },
    },
    {
      command: "npm run dev -- --port 5174 --strictPort",
      env: { VITE_API_URL: "http://127.0.0.1:3100/api" },
      url: "http://127.0.0.1:5174",
    },
  ],
});
