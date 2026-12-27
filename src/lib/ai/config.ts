import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import type { AiChecker } from "./checker";
import { GeminiChecker } from "./gemini";

/**
 * Live AI settings, all from environment variables (never in code, rule 7).
 * With GEMINI_API_KEY or AI_PILOT_CODE missing, live checking is simply off.
 */
export interface AiConfig {
  checker: AiChecker;
  pilotCode: string;
  /** USD per 1M tokens, for the cost log. Defaults: gemini-3.5-flash-lite paid-tier list price, Dec 2026. */
  priceIn: number;
  priceOut: number;
  /** Rupees per US dollar, for showing cost in paise. */
  usdInr: number;
  /** Most checks per day on one server instance (a guard against runaway cost until the database caps exist). */
  dailyCap: number;
}

// External grading is limited to the disposable synthetic harness. A key alone never enables uploads.
export function websiteAiConfig() {
  if (process.env.DATABASE_URL || process.env.SKOOLIX_DATA_DIR !== "memory" ||
      process.env.SKOOLIX_DEMO !== "1" || process.env.SKOOLIX_SYNTHETIC_AI !== "1") return null;
  return aiConfig();
}

export function aiConfig(
  env: Record<string, string | undefined> = process.env,
): AiConfig | null {
  const key = env.GEMINI_API_KEY?.trim();
  const pilotCode = env.AI_PILOT_CODE?.trim();
  if (!key || !pilotCode || pilotCode.length < 8) return null;
  return {
    checker: new GeminiChecker(
      key,
      env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
    ),
    pilotCode,
    priceIn: num(env.AI_PRICE_IN_USD_PER_M, 0.3),
    priceOut: num(env.AI_PRICE_OUT_USD_PER_M, 2.5),
    usdInr: num(env.USD_INR, 88),
    dailyCap: Math.floor(num(env.AI_DAILY_CAP, 300)),
  };
}

/** Cost of one call in paise (1 rupee = 100 paise), to 2 decimals. */
export function costPaise(
  cfg: Pick<AiConfig, "priceIn" | "priceOut" | "usdInr">,
  inputTokens: number,
  outputTokens: number,
): number {
  const usd =
    (inputTokens * cfg.priceIn + outputTokens * cfg.priceOut) / 1_000_000;
  return Math.round(usd * cfg.usdInr * 100 * 100) / 100;
}

/** Compare the typed pilot code without leaking its length or content through timing. */
export function pilotCodeOk(given: string | null, expected: string): boolean {
  if (!given) return false;
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

function num(v: string | undefined, fallback: number): number {
  const n = Number(v);
  return v && Number.isFinite(n) && n > 0 ? n : fallback;
}

/**
 * Simple in-memory limits for the pilot. They reset when the server restarts and are per instance,
 * so they are a seatbelt, not the real caps: those move to the database (ai_usage) in the next step.
 */
const hits = new Map<string, number[]>();
let day = "";
let dayCount = 0;

export function takeSlot(
  ip: string,
  dailyCap: number,
  now = Date.now(),
): "ok" | "rate" | "cap" {
  const today = new Date(now).toISOString().slice(0, 10);
  if (today !== day) {
    day = today;
    dayCount = 0;
  }
  if (dayCount >= dailyCap) return "cap";
  const windowMs = 10 * 60_000;
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= 30) return "rate";
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  dayCount++;
  return "ok";
}

/** For tests only. */
export function resetSlots() {
  hits.clear();
  day = "";
  dayCount = 0;
}
