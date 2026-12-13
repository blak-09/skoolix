import { defineConfig, devices } from "@playwright/test";

/**
 * Browser tests. They start the built app on port 3100 with a fresh, throw-away
 * demo database, so every run begins from the same demo data.
 * Run: npm run build && npm run test:e2e
 */
const PORT = 3100;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"] } },
    { name: "laptop", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      SKOOLIX_DEMO: "1",
      SKOOLIX_DATA_DIR: "memory",
      SKOOLIX_INSECURE_COOKIES: "1",
      SESSION_SECRET: "e2e-only-secret-not-used-anywhere-else-0123456789",
    },
  },
});
