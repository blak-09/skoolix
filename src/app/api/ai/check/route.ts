import { localOtpHarness } from "@/server/backend-mode";
import { NextResponse } from "next/server";
import { websiteAiConfig } from "@/lib/ai/config";
import { runCheck } from "@/lib/ai/run";
import { clientIp } from "@/server/session";

/**
 * POST /api/ai/check: one live AI check of a copy, on our own domain (rule 6).
 * Form fields: pilotCode, request (JSON: kind, subject, locale, key), page (1 to 4 photos).
 * Photos are read in memory and never stored.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!localOtpHarness()) return new Response(null, {status:404});
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json(
      { error: "invalid_request" },
      { status: 400, headers: NO_STORE },
    );
  }
  const out = await runCheck(form, (await clientIp()) ?? "unknown", websiteAiConfig());
  return out.ok
    ? NextResponse.json(out.result, { headers: NO_STORE })
    : NextResponse.json(
        { error: out.error },
        { status: out.status, headers: NO_STORE },
      );
}

/** Lets the screen know whether live checking is switched on, without saying anything else. */
export async function GET() {
  return NextResponse.json(
    { live: websiteAiConfig() !== null },
    { headers: NO_STORE },
  );
}

const NO_STORE = { "cache-control": "no-store" };
