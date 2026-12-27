import { timingSafeEqual } from "node:crypto";
import { websiteAiConfig } from "@/lib/ai/config";
import { getDb } from "@/server/db";
import { getFileStore } from "@/server/files";
import { processJobs } from "@/server/checking/worker";

/**
 * GET: the scheduled sweep (Vercel Cron). Picks up copies whose quick check after upload did not
 * finish (retries, restarts). Needs "Authorization: Bearer <CRON_SECRET>", which Vercel Cron sends.
 */
export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  if (!secret || given.length !== expected.length || !timingSafeEqual(Buffer.from(given), Buffer.from(expected))) {
    return new Response(null, { status: 401 });
  }
  const done = await processJobs(await getDb(), websiteAiConfig(), getFileStore(), { limit: 20 });
  return Response.json({ done }, { headers: { "cache-control": "no-store" } });
}
