import { defineConfig } from "@playwright/test";
import { testEnv } from "./vitest.config";

const MAIL_PORT = 3199;
const env = { ...testEnv(), RESEND_BASE_URL: `http://localhost:${MAIL_PORT}`, DOCTOR_PASSWORD: "doctor-pass-123" };

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: env.BETTER_AUTH_URL,
    reducedMotion: "reduce",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: [
    { command: "tsx e2e/mailbox.ts", url: `http://localhost:${MAIL_PORT}/health`, env: { PORT: String(MAIL_PORT) } },
    {
      command: "tsx e2e/prepare.ts && next build && next start -p 3100",
      url: `${env.BETTER_AUTH_URL}/api/health`,
      env,
      timeout: 240_000,
    },
  ],
});
