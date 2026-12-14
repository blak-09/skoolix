import type { Annotation, SheetPage } from "@/lib/api/types";
import { RULE_GAP, RULE_TOP } from "@/lib/fixtures/sheet-geometry";

/**
 * One fixed, made-up Class 8 maths sheet for the website (hero and live demo).
 * Written for the demo: no real student's work. Q3 is wrong on purpose.
 */
export const DEMO_QUESTIONS = [
  { no: 1, prompt: "3/4 + 1/8", key: "7/8", written: "7/8", ok: true, conf: 0.97 },
  { no: 2, prompt: "2x + 5 = 17", key: "x = 6", written: "x = 6", ok: true, conf: 0.95 },
  { no: 3, prompt: "x + 7 = 12", key: "x = 5", written: "x = 19", ok: false, conf: 0.93 },
  { no: 4, prompt: "25% of 80", key: "20", written: "20", ok: true, conf: 0.96 },
  { no: 5, prompt: "√144", key: "12", written: "12", ok: true, conf: 0.9 },
] as const;

export const DEMO_TOTAL = DEMO_QUESTIONS.filter((q) => q.ok).length;
export const DEMO_MAX = DEMO_QUESTIONS.length;

const yOf = (i: number) => RULE_TOP + RULE_GAP * (i * 1.5 + 1);

const annotations: Annotation[] = DEMO_QUESTIONS.flatMap((q, i): Annotation[] => {
  const y = yOf(i);
  if (q.ok) return [{ id: `d-a${q.no}`, qNo: q.no, kind: "tick", x: 520, y: y - 22, w: 34, h: 30 }];
  const answerX = 72 + `${q.no})  `.length * 10;
  return [
    { id: `d-a${q.no}`, qNo: q.no, kind: "cross", x: 520, y: y - 22, w: 30, h: 30 },
    { id: `d-c${q.no}`, qNo: q.no, kind: "circle", x: answerX - 6, y: y - 34, w: q.written.length * 12 + 18, h: 40 },
    { id: `d-n${q.no}`, qNo: q.no, kind: "note", x: 90, y: y + 30, text: "subtract 7, don't add" },
  ];
});

export const DEMO_SHEET: SheetPage = {
  id: "demo-sheet",
  pageNo: 1,
  style: "neat",
  lang: "en",
  tilt: -0.8,
  header: "Aarav  8B   Maths HW   9/12",
  lines: DEMO_QUESTIONS.map((q, i) => ({ text: `${q.no})  ${q.written}`, qNo: q.no, y: yOf(i), x: 48 })),
  annotations,
  quality: { blurry: false, dark: false, cropped: false, score: 0.94 },
};

/** The part of the sheet with writing on it (sheet units), for tighter previews. */
export const DEMO_CROP = { x: 14, y: 40, w: 572, h: 560 };
