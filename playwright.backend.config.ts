import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import { defineConfig } from "@playwright/test";

export function backendConfig(gemini: boolean) {
  const baseURL = "http://127.0.0.1:3117";
  const key = gemini ? process.env.GEMINI_API_KEY?.trim() : "";
  if (gemini && !key) throw new Error("Set GEMINI_API_KEY in .env.local before running the live check.");
  return defineConfig({
    testDir: "./tests/backend",
    workers: 1,
    retries: 0,
    timeout: 120_000,
    expect: { timeout: 25_000 },
    use: { baseURL },
    projects: [{ name: gemini ? "gemini" : "local" }],
    webServer: {
      command: `node "${createRequire(process.cwd() + "/package.json").resolve("next/dist/bin/next")}" start -H 127.0.0.1 -p 3117`,
      url: baseURL + "/login",
      timeout: 180_000,
      reuseExistingServer: false,
      env: {
        SKOOLIX_TEST_HARNESS: "1", SKOOLIX_ORIGIN: baseURL, SKOOLIX_MAIL_ENABLED: "0", SKOOLIX_PROJECT_REF: "", DATABASE_URL: "", SUPABASE_URL: "", SUPABASE_ANON_KEY: "", SUPABASE_SERVICE_ROLE_KEY: "",
        SKOOLIX_DEMO: "1", SKOOLIX_BACKEND: "1", SKOOLIX_DATA_DIR: "memory",
        SKOOLIX_FILES_DIR: "test-results/backend-files", SKOOLIX_INSECURE_COOKIES: "1",
        SESSION_SECRET: randomBytes(32).toString("hex"),
        SKOOLIX_SYNTHETIC_AI: gemini ? "1" : "0", GEMINI_API_KEY: key || "", AI_PILOT_CODE: randomBytes(16).toString("hex"),
      },
    },
  });
}

export default backendConfig(false);
