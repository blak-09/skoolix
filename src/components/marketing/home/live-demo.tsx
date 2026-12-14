"use client";

import { Check, Pause, Play, RotateCcw, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { SheetImage } from "@/components/features/sheet-image";
import { cn } from "@/lib/cn";
import { DEMO_CROP, DEMO_MAX, DEMO_QUESTIONS, DEMO_SHEET, DEMO_TOTAL } from "../demo-sheet";
import { PlaceholderTag } from "../section";

export interface LiveDemoText {
  play: string;
  pause: string;
  restart: string;
  stepOf: string;
  steps: { title: string; text: string }[];
  quality: string;
  reading: string;
  read: string;
  sure: string;
  key: string;
  rubric: string;
  resultTitle: string;
  resultPending: string;
  resultApproved: string;
  approve: string;
  total: string;
  sampleNote: string;
  sheetAlt: string;
  sampleTag: string;
}

const STEP_MS = 3600;
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

function subscribeMotion(cb: () => void) {
  const m = window.matchMedia("(prefers-reduced-motion: reduce)");
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Staged walkthrough of one homework check. Fake data, runs only in the browser. */
export default function LiveDemo({ text }: { text: LiveDemoText }) {
  const reduce = useSyncExternalStore(subscribeMotion, reducedMotion, () => true);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [approved, setApproved] = useState(false);
  const started = useRef(false);
  const last = text.steps.length - 1;

  // Start playing once, when the demo first appears (not for people who prefer less motion).
  useEffect(() => {
    if (!started.current && !reduce) {
      started.current = true;
      const id = setTimeout(() => setPlaying(true), 400);
      return () => clearTimeout(id);
    }
  }, [reduce]);

  useEffect(() => {
    if (!playing) return;
    const id = setTimeout(() => {
      if (step < last) setStep(step + 1);
      else {
        setApproved(true);
        setPlaying(false);
      }
    }, STEP_MS);
    return () => clearTimeout(id);
  }, [playing, step, last]);

  const go = useCallback((i: number) => {
    setStep(i);
    setApproved(false);
    setPlaying(false);
  }, []);
  const restart = () => {
    setStep(0);
    setApproved(false);
    setPlaying(true);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:gap-10">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => (step === last && approved ? restart() : setPlaying((p) => !p))}
            className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] bg-orange px-4 font-semibold text-navy shadow-soft hover:bg-orange-400"
          >
            {playing ? <Pause className="size-5" aria-hidden /> : <Play className="size-5" aria-hidden />}
            {playing ? text.pause : text.play}
          </button>
          <button type="button" onClick={restart} className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border border-white/25 px-4 font-semibold text-white hover:bg-white/10">
            <RotateCcw className="size-4" aria-hidden /> {text.restart}
          </button>
          <span className="ml-auto text-sm text-navy-200" aria-live="polite">
            {fill(text.stepOf, { n: step + 1, total: text.steps.length })}: {text.steps[step].title}
          </span>
        </div>
        <ol className="mt-5 space-y-2">
          {text.steps.map((s, i) => (
            <li key={s.title}>
              <button
                type="button"
                onClick={() => go(i)}
                aria-current={i === step ? "step" : undefined}
                className={cn("relative flex w-full gap-3 overflow-hidden rounded-[var(--radius-lg)] p-4 text-left transition-colors", i === step ? "bg-white text-ink" : "bg-white/5 text-navy-100 hover:bg-white/10")}
              >
                <span className={cn("grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold", i < step || (i === last && approved) ? "bg-teal-600 text-white" : i === step ? "bg-orange text-navy" : "bg-white/10 text-white")}>
                  {i < step || (i === last && approved) ? <Check className="size-4" aria-hidden /> : i + 1}
                </span>
                <span>
                  <span className={cn("block font-semibold", i === step ? "text-navy" : "text-white")}>{s.title}</span>
                  {i === step && <span className="mt-0.5 block text-base text-body">{s.text}</span>}
                </span>
                {i === step && playing && <span key={`bar-${step}`} className="absolute bottom-0 left-0 h-1 bg-orange motion-safe:animate-[grow_3.6s_linear_forwards]" aria-hidden />}
              </button>
            </li>
          ))}
        </ol>
      </div>

      <div className="rounded-[1.5rem] bg-white p-4 text-ink shadow-raised sm:p-5">
        <PlaceholderTag className="mb-3">{text.sampleTag}</PlaceholderTag>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="relative overflow-hidden rounded-xl ring-1 ring-line">
            <SheetImage page={DEMO_SHEET} crop={DEMO_CROP} showAnnotations={step >= 3} activeQ={step === 2 ? 3 : null} title={text.sheetAlt} />
            {step === 0 && (
              <>
                <div className="pointer-events-none absolute inset-3 rounded-lg border-2 border-dashed border-teal-500" aria-hidden />
                <p className="absolute inset-x-3 bottom-3 flex items-center gap-1.5 rounded-lg bg-teal-800 px-2.5 py-1.5 text-sm font-semibold text-white">
                  <Check className="size-4" aria-hidden /> {text.quality}
                </p>
              </>
            )}
            {step === 1 && <div className="pointer-events-none absolute inset-x-0 top-0 h-1/4 bg-gradient-to-b from-transparent to-teal-300/50 motion-safe:animate-[scan_2.4s_ease-in-out_infinite]" aria-hidden />}
          </div>

          <div className="min-h-64 text-base">
            {step <= 1 && (
              <div>
                <p className="font-semibold text-navy">{step === 0 ? text.steps[0].title : text.reading}</p>
                <ul className="mt-3 space-y-2">
                  {DEMO_QUESTIONS.map((q, i) => (
                    <li key={q.no} className={cn("flex items-center justify-between gap-2 rounded-lg bg-paper px-3 py-2 transition-opacity duration-500", step === 1 ? "opacity-100" : "opacity-40")} style={{ transitionDelay: step === 1 ? `${i * 300}ms` : "0ms" }}>
                      <span>
                        Q{q.no} · {text.read} <strong className="font-hand text-lg text-[#1B3A8C]">{step === 1 ? q.written : "…"}</strong>
                      </span>
                      {step === 1 && <span className="text-sm font-semibold text-teal-800">{fill(text.sure, { pct: Math.round(q.conf * 100) })}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {step === 2 && (
              <div>
                <p className="font-semibold text-navy">{text.key}</p>
                <table className="mt-3 w-full text-left">
                  <tbody>
                    {DEMO_QUESTIONS.map((q) => (
                      <tr key={q.no} className={cn("border-b border-line", q.no === 3 && "bg-warning-bg")}>
                        <th scope="row" className="py-2 pr-2 font-semibold">Q{q.no}</th>
                        <td className="py-2 pr-2 text-body">{q.prompt}</td>
                        <td className="py-2 font-semibold text-navy">{q.key}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-3 text-body">{text.rubric}</p>
              </div>
            )}
            {step >= 3 && (
              <ul className="space-y-2">
                {DEMO_QUESTIONS.map((q) => (
                  <li key={q.no} className={cn("flex items-center gap-2 rounded-lg px-3 py-2", q.ok ? "bg-success-bg" : "bg-danger-bg")}>
                    {q.ok ? <Check className="size-4 text-success" aria-hidden /> : <X className="size-4 text-danger" aria-hidden />}
                    <span className="flex-1">
                      Q{q.no} · {q.written}
                      {!q.ok && <span className="block text-sm text-danger">{q.key} ✓</span>}
                    </span>
                    <span className="font-semibold">{q.ok ? 1 : 0} / 1</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className={cn("mt-4 flex flex-wrap items-center gap-3 rounded-xl p-4 transition-colors", approved ? "bg-teal-50" : "bg-paper")} aria-live="polite">
          <div className="flex-1">
            <p className="text-sm font-semibold uppercase tracking-wider text-muted">{text.resultTitle}</p>
            <p className="font-display text-2xl font-bold text-navy">
              {step >= 3 ? `${DEMO_TOTAL} / ${DEMO_MAX}` : "– / " + DEMO_MAX}
            </p>
            <p className={cn("text-sm font-semibold", approved ? "text-teal-800" : "text-body")}>{approved ? text.resultApproved : text.resultPending}</p>
          </div>
          {step === last && !approved && (
            <button type="button" onClick={() => { setApproved(true); setPlaying(false); }} className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] bg-navy px-4 font-semibold text-white hover:bg-navy-700">
              <Check className="size-4" aria-hidden /> {text.approve}
            </button>
          )}
        </div>
        <p className="mt-3 text-sm text-muted">{text.sampleNote}</p>
      </div>
    </div>
  );
}
