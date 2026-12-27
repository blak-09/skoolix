import "server-only";
import { connection } from "next/server";
import { sessionUserId } from "./session";

/** Keep the old OTP flow available only to the disposable local test suite. */
export function localOtpHarness() {
  return !process.env.VERCEL && !process.env.DATABASE_URL && !process.env.SUPABASE_URL &&
    !process.env.SKOOLIX_PROJECT_REF && process.env.SKOOLIX_DEMO === "1" &&
    process.env.SKOOLIX_DATA_DIR === "memory" && process.env.SKOOLIX_BACKEND === "1";
}

/** Keep browser fixtures separate from signed-in accounts, including local OTP sessions. */
export async function usesServerData() {
  await connection();
  return Boolean(process.env.DATABASE_URL || process.env.SKOOLIX_PROJECT_REF || process.env.SUPABASE_URL || process.env.SKOOLIX_BACKEND === "1" || await sessionUserId());
}
