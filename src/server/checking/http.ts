import sharp from "sharp";
import "server-only";
import { MAX_UPLOAD, PdfFailure, rasterize } from "./pdf";
import { after } from "next/server";
import { websiteAiConfig } from "@/lib/ai/config";
import { getDb } from "@/server/db";
import { getFileStore } from "@/server/files";
import { hitRateLimit } from "@/server/auth/rate-limit";
import { getViewer } from "@/server/viewer";
import { processJobs } from "./worker";

/** Shared steps of the upload routes: who is asking, a rate limit, and reading the photos. */
export async function readUpload(req: Request): Promise<{ who: { userId: string; ip: string | null }; form: FormData; pages: Buffer[] } | Response> {
  const origin = req.headers.get("origin");
  const expected = process.env.SKOOLIX_ORIGIN || new URL(req.url).origin;
  if (req.headers.get("sec-fetch-site") === "cross-site" || (origin && origin !== expected) || (!origin && process.env.VERCEL))
    return json({ error: "not_allowed" }, 403);
  const viewer = await getViewer();
  if (!viewer) return json({ error: "sign_in" }, 401);
  const db = await getDb();
  // 60 copies per 10 minutes per person: plenty for a scan corner, a stop for runaway scripts.
  if (!(await hitRateLimit(db, `upload:${viewer.userId}`, 60, 600))) return json({ error: "rate_limited" }, 429);
  const size = Number(req.headers.get("content-length"));
  if (!Number.isSafeInteger(size) || size < 1 || size > MAX_UPLOAD + 65536) return json({ error: "size" }, 413);
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json({ error: "bad_file" }, 400);
  }
  const files = form.getAll("page");
  if (!files.length || files.length > 6) return json({ error: "bad_file" }, 400);
  const pages: Buffer[] = [];
  let total = 0;
  for (const f of files) {
    if (typeof f === "string") return json({ error: "bad_file" }, 400);
    total += f.size;
    if (total > MAX_UPLOAD) return json({ error: "size" }, 413);
    const data = Buffer.from(await f.arrayBuffer());
    if (data.subarray(0, 5).toString() === "%PDF-" || f.type === "application/pdf") {
      if (files.length !== 1) return json({ error: "pdf_pages" }, 400);
      try {
        pages.push(...await rasterize(data));
      } catch (error) {
        const reason = error instanceof PdfFailure ? error.reason : "pdf_invalid";
        return json({ error: reason }, reason === "pdf_busy" || reason === "pdf_unavailable" ? 503 : 400);
      }
    } else {
      try {
        const image=sharp(data,{limitInputPixels:16000000,failOn:"error"});
        const meta=await image.metadata();
        if (!["png","jpeg","webp"].includes(meta.format??"") || (meta.pages??1)>1)
          return json({error:"bad_file"},400);
        const clean=await image.rotate().resize({width:2400,height:2400,fit:"inside",withoutEnlargement:true})
          .flatten({background:"white"}).jpeg({quality:92}).toBuffer();
        if(clean.length>MAX_UPLOAD) return json({error:"size"},413);
        pages.push(clean);
      } catch { return json({error:"bad_file"},400); }
    }
  }
  return { who: { userId: viewer.userId, ip: viewer.ip }, form, pages };
}

/** Check the queued copy right after answering, so the family gets the result in seconds. */
export function kickWorker() {
  after(async () => {
    try {
      await processJobs(await getDb(), websiteAiConfig(), getFileStore(), { limit: 3 });
    } catch (e) {
      console.error(JSON.stringify({ event: "ai_worker_failed", message: e instanceof Error ? e.name : "unknown" }));
    }
  });
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}
