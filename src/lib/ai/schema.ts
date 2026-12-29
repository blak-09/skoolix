/**
 * The shapes that go in and out of a live AI check (CLAUDE.md 7.5 and 7.8).
 * Shared by the server route and the teacher screen. Nothing here calls the AI.
 */
import { z } from "zod";
import { COMPLETENESS_THRESHOLD, CONFIDENCE_THRESHOLD } from "@/lib/ai-rules";

/** "homework": AI may check by itself when confident. "test": AI only suggests; a teacher approves. */
export const CheckKind = z.enum(["homework", "test"]);
export type CheckKind = z.infer<typeof CheckKind>;

/** One line of the teacher's answer key. */
export const KeyItem = z.object({
  no: z.string().trim().min(1).max(8),
  /** Optional: the question itself, to help the AI find it on the page. */
  question: z.string().trim().max(300).optional().default(""),
  answer: z.string().trim().min(1).max(500),
  rubric: z.string().trim().max(500).optional(),
  marks: z.number().positive().max(100),
});
export type KeyItem = z.infer<typeof KeyItem>;

export const CheckRequest = z.object({
  kind: CheckKind,
  subject: z.string().trim().min(1).max(40),
  /** Language for the short feedback to the student. */
  locale: z.enum(["en", "hi"]).default("en"),
  key: z.array(KeyItem).min(1).max(40),
});
export type CheckRequest = z.infer<typeof CheckRequest>;

export const Verdict = z.enum([
  "right",
  "partly",
  "wrong",
  "not_attempted",
  "unreadable",
]);
export type Verdict = z.infer<typeof Verdict>;

/**
 * What the AI must send back. Anything that does not match this exactly is thrown away
 * and the copy goes to the teacher (rule 10).
 */
export const AiOutput = z.object({
  questions: z
    .array(
      z.object({
        no: z.string().min(1).max(8),
        studentWrote: z.string().max(500),
        verdict: Verdict,
        marks: z.number().min(0).max(100),
        reason: z.string().max(400),
        confidence: z.number().min(0).max(1),
      }),
    )
    .max(60),
  /** Short, kind feedback for the student: what to fix, never a scolding. */
  feedback: z.string().max(600),
  pageReadable: z.boolean(),
  /** True if the page had text trying to instruct the checker (it is ignored either way). */
  instructionsOnPage: z.boolean(),
});
export type AiOutput = z.infer<typeof AiOutput>;

export type FlagReason =
  | "low_confidence"
  | "unreadable"
  | "incomplete"
  | "invalid_output"
  | "instructions_on_page";

export interface CheckedQuestion {
  no: string;
  studentWrote: string;
  verdict: Verdict;
  /** Never more than the key allows. */
  marks: number;
  max: number;
  reason: string;
  confidence: number;
}

export interface CheckResult {
  kind: CheckKind;
  /**
   * homework: "checked" (AI may show it, marked "checked with AI help") or "needs_teacher".
   * test: always "suggested": nothing is final until a teacher approves.
   */
  status: "checked" | "needs_teacher" | "suggested";
  flags: FlagReason[];
  questions: CheckedQuestion[];
  total: number;
  max: number;
  /** Lowest per-question confidence: one shaky answer is enough to ask the teacher. */
  confidence: number;
  /** Share of questions attempted (0 to 1). */
  completeness: number;
  feedback: string;
  model: string;
  costPaise: number;
}

/**
 * Turn the AI's raw answer into a result we trust: checked against the schema and the key,
 * marks capped, the total worked out here (never taken from the AI), then the decision rules.
 * A raw answer that does not fit gives a "needs teacher" result with no marks.
 */
export function buildResult(
  raw: unknown,
  req: Pick<CheckRequest, "kind" | "key">,
  meta: { model: string; costPaise: number },
  thresholds = {
    confidence: CONFIDENCE_THRESHOLD,
    completeness: COMPLETENESS_THRESHOLD,
  },
): CheckResult {
  const max = round(req.key.reduce((s, k) => s + k.marks, 0));
  const parsed = AiOutput.safeParse(raw);
  const empty = (flag: FlagReason): CheckResult => ({
    kind: req.kind,
    status: req.kind === "test" ? "suggested" : "needs_teacher",
    flags: [flag],
    questions: req.key.map((k) => ({
      no: k.no,
      studentWrote: "",
      verdict: "unreadable",
      marks: 0,
      max: k.marks,
      reason: "",
      confidence: 0,
    })),
    total: 0,
    max,
    confidence: 0,
    completeness: 0,
    feedback: "",
    model: meta.model,
    costPaise: meta.costPaise,
  });
  if (!parsed.success) return empty("invalid_output");
  const out = parsed.data;

  // Every key question must be answered exactly once; extra or missing numbers mean the AI lost its place.
  const byNo = new Map(out.questions.map((q) => [norm(q.no), q]));
  if (
    byNo.size !== out.questions.length ||
    req.key.some((k) => !byNo.has(norm(k.no))) ||
    out.questions.length !== req.key.length
  ) {
    return empty("invalid_output");
  }

  const questions: CheckedQuestion[] = req.key.map((k) => {
    const q = byNo.get(norm(k.no))!;
    let marks = clamp(round(q.marks), 0, k.marks);
    // Marks must agree with the verdict: no marks for wrong or blank, full marks only for right.
    if (
      q.verdict === "wrong" ||
      q.verdict === "not_attempted" ||
      q.verdict === "unreadable"
    )
      marks = 0;
    if (q.verdict === "right") marks = k.marks;
    return {
      no: k.no,
      studentWrote: q.studentWrote,
      verdict: q.verdict,
      marks,
      max: k.marks,
      reason: q.reason,
      confidence: q.confidence,
    };
  });

  const total = round(questions.reduce((s, q) => s + q.marks, 0));
  const confidence = Math.min(...questions.map((q) => q.confidence));
  const completeness =
    questions.filter((q) => q.verdict !== "not_attempted").length /
    questions.length;

  const flags: FlagReason[] = [];
  if (!out.pageReadable || questions.some((q) => q.verdict === "unreadable"))
    flags.push("unreadable");
  if (confidence < thresholds.confidence) flags.push("low_confidence");
  if (completeness < thresholds.completeness) flags.push("incomplete");
  if (out.instructionsOnPage) flags.push("instructions_on_page");

  const status =
    req.kind === "test"
      ? "suggested"
      : flags.length
        ? "needs_teacher"
        : "checked";
  return {
    kind: req.kind,
    status,
    flags,
    questions,
    total,
    max,
    confidence,
    completeness,
    feedback: out.feedback,
    model: meta.model,
    costPaise: meta.costPaise,
  };
}

export const norm = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/^q\.?\s*/, "");
const round = (n: number) => Math.round(n * 2) / 2;
const clamp = (n: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, n));
