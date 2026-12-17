import "server-only";
import { AiVendorError, type PageImage } from "./checker";
import { costPaise, pilotCodeOk, takeSlot, type AiConfig } from "./config";
import { buildResult, CheckRequest, type CheckResult } from "./schema";

/** Vercel refuses request bodies over 4.5 MB, so the phone shrinks photos first; this is the hard stop. */
export const MAX_TOTAL_BYTES = 4 * 1024 * 1024;
export const MAX_PAGES = 4;

export type CheckError =
  | "not_configured"
  | "wrong_code"
  | "too_many_tries"
  | "rate_limited"
  | "cap_reached"
  | "invalid_request"
  | "bad_file"
  | "ai_unavailable";

export type CheckOutcome =
  | { ok: true; result: CheckResult }
  | { ok: false; status: number; error: CheckError };

const fails = new Map<string, number[]>();

/**
 * One live check: pilot code, limits, file checks, the AI call, then `buildResult`.
 * Logs only numbers (model, tokens, cost, status): never names, answers or image content (rule 7).
 */
export async function runCheck(
  form: FormData,
  ip: string,
  cfg: AiConfig | null,
  log: (line: Record<string, unknown>) => void = defaultLog,
): Promise<CheckOutcome> {
  if (!cfg) return { ok: false, status: 503, error: "not_configured" };

  // Wrong pilot codes: at most 10 tries per 10 minutes from one address.
  const now = Date.now();
  const recentFails = (fails.get(ip) ?? []).filter(
    (t) => now - t < 10 * 60_000,
  );
  if (recentFails.length >= 10)
    return { ok: false, status: 429, error: "too_many_tries" };
  if (!pilotCodeOk(str(form.get("pilotCode")), cfg.pilotCode)) {
    fails.set(ip, [...recentFails, now]);
    return { ok: false, status: 401, error: "wrong_code" };
  }

  let req: CheckRequest;
  try {
    req = CheckRequest.parse(JSON.parse(str(form.get("request")) ?? "null"));
  } catch {
    return { ok: false, status: 400, error: "invalid_request" };
  }

  const files = form
    .getAll("page")
    .filter(
      (f): f is File =>
        typeof f === "object" && f !== null && "arrayBuffer" in f,
    );
  if (files.length < 1 || files.length > MAX_PAGES)
    return { ok: false, status: 400, error: "bad_file" };
  const pages: PageImage[] = [];
  let total = 0;
  for (const f of files) {
    const data = Buffer.from(await f.arrayBuffer());
    total += data.length;
    const mime = sniff(data);
    if (!mime || data.length < 1000 || total > MAX_TOTAL_BYTES)
      return { ok: false, status: 400, error: "bad_file" };
    pages.push({ mime, data });
  }

  // Only now count it against the limits: a bad request costs nothing.
  const slot = takeSlot(ip, cfg.dailyCap);
  if (slot === "rate") return { ok: false, status: 429, error: "rate_limited" };
  if (slot === "cap") {
    log({ event: "ai_check_cap_reached" });
    return { ok: false, status: 429, error: "cap_reached" };
  }

  try {
    const r = await cfg.checker.check(req, pages);
    const paise = costPaise(cfg, r.inputTokens, r.outputTokens);
    const result = buildResult(r.raw, req, {
      model: r.model,
      costPaise: paise,
    });
    log({
      event: "ai_check",
      vendor: cfg.checker.vendor,
      model: r.model,
      kind: req.kind,
      pages: pages.length,
      questions: req.key.length,
      inTokens: r.inputTokens,
      outTokens: r.outputTokens,
      costPaise: paise,
      status: result.status,
      flags: result.flags,
    });
    return { ok: true, result };
  } catch (e) {
    const reason = e instanceof AiVendorError ? e.reason : "unavailable";
    log({
      event: "ai_check_failed",
      vendor: cfg.checker.vendor,
      reason,
      detail: e instanceof AiVendorError ? e.message : "unexpected",
    });
    return { ok: false, status: 502, error: "ai_unavailable" };
  }
}

/** Trust the bytes, not the file name or the browser's type. */
export function sniff(b: Buffer): PageImage["mime"] | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)
    return "image/jpeg";
  if (
    b.length > 8 &&
    b
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  )
    return "image/png";
  if (
    b.length > 12 &&
    b.toString("ascii", 0, 4) === "RIFF" &&
    b.toString("ascii", 8, 12) === "WEBP"
  )
    return "image/webp";
  return null;
}

/** For tests only. */
export function resetFails() {
  fails.clear();
}

const str = (v: FormDataEntryValue | null) =>
  typeof v === "string" ? v : null;

function defaultLog(line: Record<string, unknown>) {
  console.info(JSON.stringify(line));
}
