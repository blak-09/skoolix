import "server-only";
import { connection } from "next/server";
import { sessionUserId } from "./session";

/** Keep browser fixtures separate from signed-in accounts, including local OTP sessions. */
export async function usesServerData() {
  await connection();
  return Boolean(process.env.DATABASE_URL || process.env.SKOOLIX_PROJECT_REF || process.env.SUPABASE_URL || process.env.SKOOLIX_BACKEND === "1" || await sessionUserId());
}
