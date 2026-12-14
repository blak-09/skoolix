/**
 * Makes fake handwritten answer sheets and fake AI results for them.
 * The sheet is drawn later by the SheetImage component (Caveat font on lined paper),
 * so no photos of real children's work are ever used.
 */
import type { AiResult, Annotation, HandwritingStyle, Locale, QuestionResult, SheetPage, Verdict } from "@/lib/api/types";
import type { BankQ } from "./content";
import { HINDI_SAMPLE_LINES } from "./content";
import type { Rng } from "./rng";

import { RULE_GAP, RULE_TOP } from "./sheet-geometry";
export { RULE_GAP, RULE_TOP, SHEET_H, SHEET_W } from "./sheet-geometry";

const CONF_RANGE: Record<HandwritingStyle, [number, number]> = {
  neat: [0.9, 0.99],
  cursive: [0.82, 0.95],
  rough: [0.6, 0.88],
};

interface AttemptOptions {
  rng: Rng;
  id: string;
  questions: BankQ[];
  /** 0–1: how likely each answer is right. */
  skill: number;
  style: HandwritingStyle;
  header: string;
  lang?: Locale;
  checkedAt: string;
  model?: string;
  /** Leave the last questions blank (incomplete work). */
  skipLast?: number;
}

export function makeAttempt(o: AttemptOptions): { page: SheetPage; ai: AiResult } {
  const { rng } = o;
  const results: QuestionResult[] = [];
  const lines: SheetPage["lines"] = [];
  const annotations: Annotation[] = [];
  const [cLo, cHi] = CONF_RANGE[o.style];

  o.questions.forEach((q, i) => {
    const no = i + 1;
    const y = RULE_TOP + RULE_GAP * (i * 1.5 + 1);
    const skipped = o.skipLast ? i >= o.questions.length - o.skipLast : false;
    let verdict: Verdict;
    if (skipped) verdict = "unanswered";
    else if (rng.chance(o.skill)) verdict = "correct";
    else if (q.marks >= 2 && rng.chance(0.45)) verdict = "partial";
    else verdict = "wrong";

    const written = verdict === "correct" ? q.answer : verdict === "partial" ? partialOf(q.answer) : verdict === "wrong" ? q.wrong : "";
    const marks = verdict === "correct" ? q.marks : verdict === "partial" ? Math.floor(q.marks / 2) || 0.5 : 0;
    const confidence = round2(cLo + rng.next() * (cHi - cLo));

    lines.push({ text: `${no})  ${written}`, qNo: no, y, x: 48 });
    results.push({
      qNo: no,
      verdict,
      marks,
      max: q.marks,
      read: written,
      feedback: verdict === "correct" ? "" : verdict === "unanswered" ? "Not attempted. Please try this one." : q.feedback,
      confidence: verdict === "unanswered" ? 0.99 : confidence,
    });

    // Caveat at 30px is about 12 units per letter; the answer starts after "N)  ".
    const answerX = 72 + `${no})  `.length * 10;
    const answerW = Math.min(written.length * 12 + 18, 500 - answerX);
    if (verdict === "correct") {
      annotations.push({ id: `${o.id}-a${no}`, qNo: no, kind: "tick", x: 520, y: y - 22, w: 34, h: 30 });
    } else if (verdict === "wrong") {
      annotations.push({ id: `${o.id}-a${no}`, qNo: no, kind: "cross", x: 520, y: y - 22, w: 30, h: 30 });
      annotations.push({ id: `${o.id}-c${no}`, qNo: no, kind: "circle", x: answerX - 6, y: y - 34, w: answerW, h: 40 });
      annotations.push({ id: `${o.id}-n${no}`, qNo: no, kind: "note", x: 90, y: y + 30, text: shortNote(q.feedback) });
    } else if (verdict === "partial") {
      annotations.push({ id: `${o.id}-a${no}`, qNo: no, kind: "tick", x: 520, y: y - 22, w: 34, h: 30 });
      annotations.push({ id: `${o.id}-n${no}`, qNo: no, kind: "note", x: 90, y: y + 30, text: `${marks}/${q.marks}: ${shortNote(q.feedback)}` });
    }
  });

  if (o.lang === "hi") {
    // A Hindi page: the lines are shown as a sample of Hindi handwriting.
    lines.length = 0;
    HINDI_SAMPLE_LINES.forEach((t, i) => lines.push({ text: t, y: RULE_TOP + RULE_GAP * (i + 1), x: 40 }));
  }

  const total = results.reduce((s, r) => s + r.marks, 0);
  const max = results.reduce((s, r) => s + r.max, 0);
  const attempted = results.filter((r) => r.verdict !== "unanswered").length;
  const confidence = round2(Math.min(...results.map((r) => r.confidence)));

  const page: SheetPage = {
    id: `${o.id}-p1`,
    pageNo: 1,
    style: o.style,
    lang: o.lang ?? "en",
    tilt: round2((rng.next() - 0.5) * 2.4),
    header: o.header,
    lines,
    annotations,
    quality: { blurry: false, dark: false, cropped: false, score: round2(0.82 + rng.next() * 0.17) },
  };
  const ai: AiResult = {
    questions: results,
    total,
    max,
    confidence,
    completeness: round2(attempted / results.length),
    model: o.model ?? "vision-small (sample)",
    costPaise: rng.int(6, 14),
    checkedAt: o.checkedAt,
  };
  return { page, ai };
}

function partialOf(answer: string): string {
  // Half an answer: e.g. "x = 3 or −3" → "x = 3".
  const cut = answer.split(/ or | and |, |→/)[0];
  return cut === answer ? answer.slice(0, Math.max(3, Math.ceil(answer.length / 2))) + "…" : cut;
}

function shortNote(s: string): string {
  return s.length > 34 ? s.slice(0, 32).replace(/\s+\S*$/, "") + "…" : s;
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}
