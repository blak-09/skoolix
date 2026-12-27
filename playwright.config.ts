import { defineConfig, devices } from "@playwright/test";
import { backendConfig } from "./playwright.backend.config";

export default defineConfig({
  ...backendConfig(false),
  testDir: "./tests/e2e",
  projects: [
    { name: "desktop", use: devices["Desktop Chrome"] },
    { name: "mobile", use: devices["Pixel 5"] },
  ],
});
