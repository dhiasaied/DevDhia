import { defineConfig } from "@playwright/test";

try {
  process.loadEnvFile(".env.e2e"); // DEVDHIA_EMAIL / DEVDHIA_PASSWORD (bin/console app:user:create … --write-env=../.env.e2e)
} catch {
  /* signed-in tests are skipped */
}

/** End-to-end tests against the running app (Symfony on :8010 + Angular on :5196, or production). */
export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  workers: 1,
  use: {
    baseURL: process.env.DEVDHIA_BASE ?? "http://localhost:5196",
    channel: process.env.PW_CHANNEL ?? "chrome",
    viewport: { width: 1366, height: 820 },
    launchOptions: { args: ["--ignore-gpu-blocklist"] },
    screenshot: "only-on-failure",
  },
  reporter: [["list"]],
});
