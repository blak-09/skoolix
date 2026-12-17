import "server-only";
import { after } from "next/server";
import { aiConfig } from "@/lib/ai/config";
import { getDb } from "@/server/db";
import { getFileStore } from "@/server/files";
import { hitRateLimit } from "@/server/auth/rate-limit";
import { getViewer } from "@/server/viewer";
import { processJobs } from "./worker";

/** Shared steps of the upload routes: who is asking, a rate limit, and reading the photos. */
export async function readUpload(req: Request): Promise<{ who: { userId: string; ip: string | null }; form: FormData; pages: Buffer[] } | Response> {
  const viewer = await getViewer();
  if (!viewer) return json({ error: "sign_in" }, 401);
  const db = await getDb();
  // 60 copies per 10 minutes per person: plenty for a scan corner, a stop for runaway scripts.
  if (!(await hitRateLimit(db, `upload:${viewer.userId}`, 60, 600))) return json({ error: "rate_limited" }, 429);
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json({ error: "bad_file" }, 400);
  }
  const pages: Buffer[] = [];
  for (const f of form.getAll("page")) {
    if (typeof f === "string") return json({ error: "bad_file" }, 400);
    pages.push(Buffer.from(await f.arrayBuffer()));
  }
  return { who: { userId: viewer.userId, ip: viewer.ip }, form, pages };
}

/** Check the queued copy right after answering, so the family gets the result in seconds. */
export function kickWorker() {
  after(async () => {
    try {
      await processJobs(await getDb(), aiConfig(), getFileStore(), { limit: 3 });
    } catch (e) {
      console.error(JSON.stringify({ event: "ai_worker_failed", message: e instanceof Error ? e.name : "unknown" }));
    }
  });
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}
