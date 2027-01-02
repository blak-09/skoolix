import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { AiVendorError } from "../src/lib/ai/checker";
import { GeminiChecker } from "../src/lib/ai/gemini";
import { model } from "./synthetic-maths";
import { runSynthetic } from "./synthetic-report";
import { fileURLToPath } from "node:url";

const directory = fileURLToPath(new URL("../.data/gemini-reports/", import.meta.url));

async function main() {
  const args = process.argv.slice(2);
  if (!args.length) {
    process.exitCode = await runSynthetic(directory);
    return;
  }
  if (args.length !== 1 || args[0] !== "--confirm-free-tier") {
    console.error("Unknown options. No files, account details or keys accepted as arguments.");
    process.exitCode = 2;
    return;
  }
  // Only the explicit live command reads this one project-local key. Ignore other settings.
  process.exitCode = await runSynthetic(directory, () => {
    const key = parseEnv(readFileSync(new URL("../.env.local", import.meta.url), "utf8")).GEMINI_API_KEY?.trim();
    if (!key || process.env.NODE_TLS_REJECT_UNAUTHORIZED === "0") throw new AiVendorError("not_configured");
    return new GeminiChecker(key, model);
  });
}

main().catch(() => {
  console.error("Unable to save the report. Check .data/gemini-reports permissions and disk space.");
  process.exitCode = 2;
});
