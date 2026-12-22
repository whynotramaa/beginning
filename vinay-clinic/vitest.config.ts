import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": path.join(import.meta.dirname, "src") } },
  test: { include: ["tests/**/*.test.ts"], globalSetup: "tests/setup.ts", env: testEnv(), fileParallelism: false },
});

export function testEnv() {
  return {
    DATABASE_MIGRATION_URL:
      process.env.TEST_DATABASE_MIGRATION_URL ?? "postgresql://clinic_owner:ownerpw@localhost:5432/vinay_rebuild_test",
    DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgresql://clinic_app:apppw@localhost:5432/vinay_rebuild_test",
    BETTER_AUTH_SECRET: "test-only-secret-test-only-secret-1234",
    BETTER_AUTH_URL: "http://localhost:3100",
    EMAIL_FROM: "Clinic <clinic@example.com>",
    RESEND_API_KEY: "re_test",
    CRON_SECRET: "test-cron-secret",
  };
}
