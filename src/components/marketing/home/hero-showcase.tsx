"use client";

import { useReducedMotionSafe } from "@/lib/use-reduced-motion";
import { motion, useMotionValue, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef, useState } from "react";
import { SheetImage } from "@/components/features/sheet-image";
import { cn } from "@/lib/cn";
import { SHEET_H, SHEET_W } from "@/lib/fixtures/sheet-geometry";
import { DEMO_SHEET } from "../demo-sheet";

export interface ShowcaseText {
  legendLabel: string;
  legend: string[];
  alt: string;
  photo: string;
  reading: string;
  read: string;
  score: string;
  scoreLabel: string;
  teacher: string;
  approved: string;
  parent: string;
  scrollHint: string;
  sampleTag: string;
}

/** Scroll progress (0 to 1) at which each of the five stages starts. */
const STAGES = [0, 0.14, 0.3, 0.62, 0.82];
const RED = "#D93A2B";
const GREEN = "#2E9E5B";
const BLUE = "#2BB8C4";

/** Where each written answer sits on the sheet (sheet units), for the "reading" boxes. */
const answers = DEMO_SHEET.lines.map((l) => ({ q: l.qNo!, x: (l.x ?? 48) + 18, y: l.y - 36, w: 40 + l.text.length * 13, h: 44 }));

/**
 * Hero showcase: a made-up Class 8 maths homework page that gets checked as you scroll.
 * Notebook, photo, AI reads and marks it, teacher looks at the one exception, parent informed.
 * With reduced motion it shows the finished, checked page and nothing moves.
 */
export function HeroShowcase({ text }: { text: ShowcaseText }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotionSafe();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.25", "end end"] });
  // Less motion: progress stays at the end, so every mark shows at once and nothing moves.
  const done = useMotionValue(1);
  const progress = reduce ? done : scrollYProgress;
  const [stage, setStage] = useState(0);
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    let s = 0;
    STAGES.forEach((start, i) => {
      if (v >= start) s = i;
    });
    setStage((cur) => (cur === s ? cur : s));
  });
  const shown = reduce ? 4 : stage;

  return (
    <div ref={ref} className={cn("relative", !reduce && "h-[200vh] sm:h-[230vh]")}>
      <div className={cn("flex flex-col items-center", !reduce && "sticky top-[5.5rem] h-[calc(100svh-6rem)] justify-center")}>
        <Sheet progress={progress} text={text} />
        {/* On phones the step's words sit under the page, so nothing covers the answers. */}
        <p aria-hidden className="mt-4 min-h-6 text-center text-base font-semibold text-s-accent sm:hidden">
          {[null, text.photo, text.reading, text.teacher, text.parent][shown]}
        </p>
        <Legend text={text} active={shown} />
        {!reduce && (
          <p aria-hidden className={cn("mt-3 text-sm text-s-muted transition-opacity duration-300", shown > 0 && "opacity-0")}>
            {text.scrollHint} ↓
          </p>
        )}
      </div>
    </div>
  );
}

/** A value that goes 0 → 1 between two points of the scroll. */
function useStep(p: MotionValue<number>, from: number, to: number) {
  return useTransform(p, [from, to], [0, 1], { clamp: true });
}

function Sheet({ progress: p, text }: { progress: MotionValue<number>; text: ShowcaseText }) {
  // Stage 1: the notebook page settles in; stacked pages behind drift apart (parallax).
  const backA = useTransform(p, [0, 1], [10, -26]);
  const backB = useTransform(p, [0, 1], [18, -44]);
  const sheetRotate = useTransform(p, [0, 0.12], [-4, 0]);
  // Stage 2: a camera frame snaps around the page.
  const frame = useStep(p, 0.14, 0.22);
  const frameOut = useTransform(p, [0.28, 0.32], [1, 0]);
  // Stage 3: a scan line reads the page, boxes appear around each answer, then marks.
  const scanY = useTransform(p, [0.3, 0.46], [0, SHEET_H]);
  const scanOpacity = useTransform(p, [0.29, 0.31, 0.45, 0.47], [0, 1, 1, 0]);
  // Stage 4: the score; the teacher looks at Q3 only. Stage 5: approved, parent informed.
  const score = useStep(p, 0.58, 0.64);
  const teacher = useStep(p, 0.62, 0.7);
  const approved = useStep(p, 0.82, 0.88);
  const parent = useStep(p, 0.86, 0.94);
  const frameShown = useTransform(() => frame.get() * frameOut.get());
  const frameScale = useTransform(frame, [0, 1], [1.08, 1]);
  const readDone = useTransform(p, [0.46, 0.5, 0.56, 0.6], [0, 1, 1, 0]);

  return (
    <div className="relative w-[78%] max-w-[min(30rem,54svh)] sm:w-full">
      {/* Pages stacked behind, for depth */}
      <motion.div aria-hidden style={{ y: backB }} className="absolute inset-0 -z-20 translate-x-6 rotate-[5deg] rounded-[10px] bg-[#EDE7D8] opacity-70 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.7)]" />
      <motion.div aria-hidden style={{ y: backA }} className="absolute inset-0 -z-10 -translate-x-4 -rotate-[3deg] rounded-[10px] bg-[#F4EFE2] opacity-85 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.7)]" />
      {/* Soft glow under the page */}
      <div aria-hidden className="absolute -inset-10 -z-30 rounded-full bg-[radial-gradient(closest-side,rgb(43_184_196/0.28),transparent)]" />

      <motion.div style={{ rotate: sheetRotate }} className="relative overflow-hidden rounded-[10px] shadow-[0_40px_80px_-30px_rgb(0_0_0/0.75)] ring-1 ring-black/10">
        <SheetImage page={DEMO_SHEET} showAnnotations={false} title={text.alt} />
        <svg viewBox={`0 0 ${SHEET_W} ${SHEET_H}`} className="absolute inset-0 size-full" aria-hidden>
          <g transform={`rotate(${DEMO_SHEET.tilt} ${SHEET_W / 2} ${SHEET_H / 2})`}>
            {/* reading boxes */}
            {answers.map((a, i) => (
              <ReadBox key={a.q} a={a} p={p} from={0.32 + i * 0.026} />
            ))}
            {/* scan line */}
            <motion.g style={{ y: scanY, opacity: scanOpacity }}>
              <rect x="0" y="-60" width={SHEET_W} height="60" fill="url(#scan-glow)" />
              <rect x="0" y="-2" width={SHEET_W} height="3" fill={BLUE} />
            </motion.g>
            <defs>
              <linearGradient id="scan-glow" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor={BLUE} stopOpacity="0" />
                <stop offset="1" stopColor={BLUE} stopOpacity="0.28" />
              </linearGradient>
            </defs>
            {/* red-pen marks, one question at a time */}
            {DEMO_SHEET.annotations.map((a, i) => (
              <Mark key={a.id} a={a} p={p} from={0.44 + i * 0.022} />
            ))}
            {/* teacher's green approval */}
            <motion.path
              d="M452 610 l22 24 l48 -60"
              fill="none"
              stroke={GREEN}
              strokeWidth="9"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ pathLength: approved, opacity: approved }}
            />
          </g>
        </svg>

        {/* camera frame */}
        <motion.div aria-hidden style={{ opacity: frameShown, scale: frameScale }} className="pointer-events-none absolute inset-3">
          {["left-0 top-0 border-l-4 border-t-4", "right-0 top-0 border-r-4 border-t-4", "bottom-0 left-0 border-b-4 border-l-4", "bottom-0 right-0 border-b-4 border-r-4"].map((c) => (
            <span key={c} className={cn("absolute size-10 rounded-[6px] border-[#2BB8C4]", c)} />
          ))}
        </motion.div>

        <span className="absolute left-3 top-3 rounded-full border border-dashed border-[#C9A96B] bg-[#FFF7E6] px-2.5 py-0.5 text-sm font-semibold uppercase tracking-wide text-[#7A4E00]">{text.sampleTag}</span>
      </motion.div>

      {/* Chips around the page */}
      <Chip value={frameShown} className="-left-2 top-[12%] sm:-left-24" tone="teal">
        {text.photo}
      </Chip>
      <Chip value={scanOpacity} className="-right-2 top-[26%] sm:-right-28" tone="teal">
        {text.reading}
      </Chip>
      <Chip value={readDone} className="-right-2 top-[26%] sm:-right-28" tone="teal">
        {text.read}
      </Chip>
      <Chip value={score} className="-right-3 -top-7 sm:-right-16 sm:top-[8%]" tone="score">
        <span className="font-display text-2xl font-bold tabular">{text.score}</span>
        <span className="block text-sm font-medium opacity-80">{text.scoreLabel}</span>
      </Chip>
      <Chip value={teacher} className="-left-3 top-[44%] sm:-left-32" tone="orange">
        {text.teacher}
      </Chip>
      <Chip value={approved} className="-left-3 bottom-[16%] sm:-left-24" tone="green">
        {text.approved}
      </Chip>
      <Chip value={parent} className="-right-3 bottom-[4%] max-w-[15rem] sm:-right-28" tone="glass">
        {text.parent}
      </Chip>
    </div>
  );
}

function ReadBox({ a, p, from }: { a: (typeof answers)[number]; p: MotionValue<number>; from: number }) {
  const v = useStep(p, from, from + 0.02);
  return <motion.rect x={a.x} y={a.y} width={a.w} height={a.h} rx="6" fill="rgb(43 184 196 / 0.1)" stroke={BLUE} strokeWidth="2.5" strokeDasharray="6 5" style={{ opacity: useTransform(() => v.get() * readBoxesVisible(p.get())) }} />;
}

function Mark({ a, p, from }: { a: (typeof DEMO_SHEET.annotations)[number]; p: MotionValue<number>; from: number }) {
  const v = useStep(p, from, from + 0.04);
  const w = a.w ?? 30;
  const h = a.h ?? 30;
  const common = { fill: "none", stroke: RED, strokeWidth: 3.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (a.kind) {
    case "tick":
      return <motion.path {...common} d={`M${a.x} ${a.y + h * 0.55} L${a.x + w * 0.38} ${a.y + h} L${a.x + w} ${a.y}`} style={{ pathLength: v, opacity: v }} />;
    case "cross":
      return <motion.path {...common} d={`M${a.x} ${a.y} L${a.x + w} ${a.y + h} M${a.x + w} ${a.y} L${a.x} ${a.y + h}`} style={{ pathLength: v, opacity: v }} />;
    case "circle":
      return <motion.ellipse {...common} cx={a.x + w / 2} cy={a.y + h / 2} rx={w / 2 + 6} ry={h / 2} style={{ pathLength: v, opacity: v }} />;
    default:
      return (
        <motion.text x={a.x} y={a.y} fill={RED} fontSize="22" style={{ fontFamily: "var(--font-hand)", opacity: v }}>
          {a.text}
        </motion.text>
      );
  }
}

function Chip({ value, className, tone, children }: { value: MotionValue<number>; className?: string; tone: "teal" | "orange" | "green" | "score" | "glass"; children: React.ReactNode }) {
  const y = useTransform(value, [0, 1], [10, 0]);
  return (
    <motion.div
      aria-hidden
      style={{ opacity: value, y }}
      className={cn(
        "pointer-events-none absolute z-10 hidden rounded-[14px] sm:block px-3.5 py-2 text-sm font-semibold shadow-[0_16px_40px_-16px_rgb(0_0_0/0.6)] backdrop-blur-md sm:text-base",
        tone === "teal" && "border border-[#2BB8C4]/40 bg-[#0B1426]/90 text-[#9BE6EC]",
        tone === "orange" && "border border-[#F28C28]/50 bg-[#2A1A08]/90 text-[#FFC98A]",
        tone === "green" && "border border-[#2E9E5B]/50 bg-[#0C2418]/90 text-[#8FE0B0]",
        tone === "glass" && "border border-white/15 bg-[#0B1426]/90 text-[#F5F7FA]",
        tone === "score" && "block bg-[linear-gradient(135deg,#2BB8C4,#F28C28)] text-[#070D1B]",
        className,
      )}
    >
      {children}
    </motion.div>
  );
}

function Legend({ text, active }: { text: ShowcaseText; active: number }) {
  return (
    <ol aria-label={text.legendLabel} className="mt-6 flex max-w-full flex-wrap items-center justify-center gap-x-4 gap-y-2 px-2">
      {text.legend.map((l, i) => (
        <li key={l} aria-current={i === active ? "step" : undefined} className={cn("flex items-center gap-2 text-sm font-semibold uppercase tracking-wider transition-colors duration-300", i <= active ? "text-s-text" : "text-s-muted")}>
          <span aria-hidden className={cn("size-2.5 rounded-full transition-all duration-300", ["bg-[#A9B4C4]", "bg-[#2BB8C4]", "bg-[#5B8DEF]", "bg-[#F28C28]", "bg-[#2E9E5B]"][i], i === active ? "scale-150 shadow-[0_0_12px_currentColor]" : i < active ? "" : "opacity-40")} />
          {l}
        </li>
      ))}
    </ol>
  );
}

/** Reading boxes only show while the page is being read (they make way for the marks). */
function readBoxesVisible(p: number) {
  return p < 0.3 || p > 0.54 ? 0 : 1;
}
