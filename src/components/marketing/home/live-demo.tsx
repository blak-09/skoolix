"use client";

import { Check, Pause, Play, RotateCcw, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { SheetImage } from "@/components/features/sheet-image";
import { cn } from "@/lib/cn";
import { DEMO_CROP, DEMO_MAX, DEMO_QUESTIONS, DEMO_SHEET, DEMO_TOTAL } from "../demo-sheet";
import { pillClass } from "../stage";

export interface LiveDemoText {
  play: string;
  pause: string;
  restart: string;
  replay: string;
  stepOf: string;
  stepsLabel: string;
  steps: { title: string; text: string }[];
  quality: string;
  checks: string[];
  reading: string;
  read: string;
  sure: string;
  key: string;
  rubric: string;
  match: string;
  noMatch: string;
  feedbackTitle: string;
  feedback: string;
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

/** Types text out letter by letter. Screen readers get the whole text at once. */
function Typed({ text, delay = 0, run }: { text: string; delay?: number; run: boolean }) {
  const [n, setN] = useState(run ? 0 : text.length);
  useEffect(() => {
    if (!run) return;
    let i = 0;
    let iv: ReturnType<typeof setInterval> | undefined;
    const start = setTimeout(() => {
      iv = setInterval(() => {
        i += 1;
        setN(i);
        if (i >= text.length && iv) clearInterval(iv);
      }, 70);
    }, delay);
    return () => {
      clearTimeout(start);
      if (iv) clearInterval(iv);
    };
  }, [run, text, delay]);
  const shown = run ? n : text.length;
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {text.slice(0, shown)}
        {shown < text.length && <span className="ml-px inline-block h-[1em] w-0.5 translate-y-0.5 animate-pulse bg-s-accent" />}
      </span>
    </>
  );
}

/**
 * Staged walkthrough of one homework check, on the dark website stage.
 * Fake data, runs only in the browser. Plays by itself once it is on screen
 * (not for people who prefer less motion), pauses when scrolled away.
 */
export default function LiveDemo({ text }: { text: LiveDemoText }) {
  const reduce = useSyncExternalStore(subscribeMotion, reducedMotion, () => true);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [approved, setApproved] = useState(false);
  const [run, setRun] = useState(0); // bumps on replay so the typing starts over
  const root = useRef<HTMLDivElement>(null);
  const autoStarted = useRef(false);
  const autoPaused = useRef(false);
  const last = text.steps.length - 1;
  const done = step === last && approved;

  // Start once when at least a third of the demo is visible; pause while it is off screen.
  useEffect(() => {
    const el = root.current;
    if (!el || reduce) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !autoStarted.current) {
          autoStarted.current = true;
          setPlaying(true);
        } else if (e.isIntersecting && autoPaused.current) {
          autoPaused.current = false;
          setPlaying(true);
        } else if (!e.isIntersecting) {
          setPlaying((p) => {
            if (p) autoPaused.current = true;
            return false;
          });
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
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
    autoPaused.current = false;
    setStep(i);
    setApproved(false);
    setPlaying(false);
  }, []);
  const replay = () => {
    autoPaused.current = false;
    setStep(0);
    setApproved(false);
    setRun((r) => r + 1);
    setPlaying(true);
  };
  const toggle = () => {
    autoPaused.current = false;
    if (done) replay();
    else setPlaying((p) => !p);
  };

  const animate = !reduce;
  const progress = done ? 1 : (step + (playing ? 0.5 : 0)) / last;

  return (
    <div ref={root}>
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button type="button" onClick={toggle} className={pillClass("primary", "sm")}>
          {playing ? <Pause className="size-5" aria-hidden /> : done ? <RotateCcw className="size-5" aria-hidden /> : <Play className="size-5" aria-hidden />}
          {playing ? text.pause : done ? text.replay : text.play}
        </button>
        <button type="button" onClick={replay} className={pillClass("secondary", "sm")}>
          <RotateCcw className="size-4" aria-hidden /> {text.restart}
        </button>
      </div>
      <p className="mt-3 text-center text-base text-s-muted" aria-live="polite">
        {fill(text.stepOf, { n: step + 1, total: text.steps.length })}: <span className="font-semibold text-s-text">{text.steps[step].title}</span>
      </p>

      {/* Stepper */}
      <div className="relative mx-auto mt-6 max-w-4xl">
        <div className="absolute inset-x-[10%] top-5 h-0.5 rounded-full bg-s-border" aria-hidden>
          <div className="h-full rounded-full bg-[linear-gradient(90deg,#2BB8C4,#F28C28)] transition-[width] duration-700 ease-out" style={{ width: `${progress * 100}%` }} />
        </div>
        <ol aria-label={text.stepsLabel} className="relative grid grid-cols-5">
          {text.steps.map((s, i) => {
            const passed = i < step || done;
            const current = i === step && !done;
            return (
              <li key={s.title} className="flex justify-center">
                <button type="button" onClick={() => go(i)} aria-current={i === step ? "step" : undefined} className="group flex min-h-11 flex-col items-center gap-2 rounded-xl px-1 text-center">
                  <span
                    className={cn(
                      "grid size-10 place-items-center rounded-full border text-sm font-bold transition-colors duration-300",
                      passed && "border-transparent bg-s-accent text-[#070D1B]",
                      current && "border-[#F28C28] bg-s-bg-2 text-s-text shadow-[var(--s-glow-orange)]",
                      !passed && !current && "border-s-border-strong bg-s-bg-2 text-s-muted group-hover:border-s-accent",
                    )}
                  >
                    {passed ? <Check className="size-4" aria-hidden /> : i + 1}
                  </span>
                  <span className={cn("hidden text-sm font-semibold leading-snug sm:block", i === step ? "text-s-text" : "text-s-muted")}>{s.title}</span>
                  <span className="sr-only sm:hidden">{s.title}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Stage */}
      <div className="mt-10 grid items-start gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-8">
        <figure className="relative mx-auto w-full max-w-md">
          <div className="relative overflow-hidden rounded-2xl shadow-[0_30px_80px_-30px_rgb(0_0_0/0.7)] ring-1 ring-s-border">
            <SheetImage page={DEMO_SHEET} crop={DEMO_CROP} showAnnotations={step >= 3} activeQ={step === 2 ? 3 : null} title={text.sheetAlt} />
            {step === 0 && (
              <div className="pointer-events-none absolute inset-3" aria-hidden>
                {["left-0 top-0 border-l-4 border-t-4 rounded-tl-xl", "right-0 top-0 border-r-4 border-t-4 rounded-tr-xl", "bottom-0 left-0 border-b-4 border-l-4 rounded-bl-xl", "bottom-0 right-0 border-b-4 border-r-4 rounded-br-xl"].map((c) => (
                  <span key={c} className={cn("absolute size-10 border-[#2BB8C4]", c)} />
                ))}
              </div>
            )}
            {step === 1 && animate && <div className="pointer-events-none absolute inset-x-0 top-0 h-1/4 bg-gradient-to-b from-transparent to-[#2BB8C4]/45 animate-[scan_2.4s_ease-in-out_infinite]" aria-hidden />}
            {approved && (
              <div className="absolute bottom-4 right-4 flex rotate-[-6deg] items-center gap-1.5 rounded-lg border-2 border-[#2E9E5B] bg-[#FBF8F0]/95 px-3 py-1.5 font-display text-base font-bold text-[#1F6E3F]">
                <Check className="size-5" aria-hidden /> {DEMO_TOTAL} / {DEMO_MAX}
              </div>
            )}
          </div>
          <figcaption className="absolute -top-3 left-4 rounded-full bg-[#FFB347] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#070D1B]">{text.sampleTag}</figcaption>
        </figure>

        <div className="s-glass min-h-[22rem] p-5 text-base sm:p-6">
          <p className="font-display text-xl font-bold text-s-text">{text.steps[step].title}</p>
          <p className="mt-1 text-s-muted">{text.steps[step].text}</p>

          <div className="mt-5">
            {step === 0 && (
              <ul className="grid gap-2 sm:grid-cols-2">
                {text.checks.map((c, i) => (
                  <li key={c} className={cn("flex items-center gap-2 rounded-xl border border-s-border bg-s-bg-2/60 px-3 py-2.5", animate && "animate-[fade-up_0.5s_both]")} style={animate ? { animationDelay: `${i * 250}ms` } : undefined}>
                    <span className="grid size-6 place-items-center rounded-full bg-[#2E9E5B] text-white">
                      <Check className="size-3.5" aria-hidden />
                    </span>
                    <span className="text-s-text">{c}</span>
                  </li>
                ))}
                <li className="font-semibold text-s-accent sm:col-span-2">{text.quality}</li>
              </ul>
            )}

            {step === 1 && (
              <ul className="space-y-2" key={`read-${run}`}>
                {DEMO_QUESTIONS.map((q, i) => (
                  <li key={q.no} className="flex items-center gap-3 rounded-xl border border-s-border bg-s-bg-2/60 px-3 py-2">
                    <span className="w-8 shrink-0 font-semibold text-s-muted">Q{q.no}</span>
                    <span className="min-w-0 flex-1 text-s-text">
                      {text.read} <strong className="whitespace-nowrap font-mono text-s-accent-2">
                        <Typed text={q.written} delay={i * 500} run={animate} />
                      </strong>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 sm:w-32">
                      <span className="hidden h-1.5 flex-1 overflow-hidden rounded-full bg-s-border sm:block" aria-hidden>
                        <span className={cn("block h-full rounded-full bg-s-accent", animate && "origin-left animate-[s-grow-x_1.2s_ease-out_both]")} style={{ width: `${q.conf * 100}%`, animationDelay: animate ? `${i * 500}ms` : undefined }} />
                      </span>
                      <span className="text-sm font-semibold text-s-muted">{fill(text.sure, { pct: Math.round(q.conf * 100) })}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {step === 2 && (
              <div>
                <table className="w-full text-left">
                  <caption className="mb-2 text-left font-semibold text-s-text">{text.key}</caption>
                  <tbody>
                    {DEMO_QUESTIONS.map((q) => (
                      <tr key={q.no} className={cn("border-b border-s-border", !q.ok && "bg-[#D93A2B]/10")}>
                        <th scope="row" className="py-2 pl-2 pr-2 font-semibold text-s-muted">Q{q.no}</th>
                        <td className="py-2 pr-2 text-s-muted">{q.prompt}</td>
                        <td className="py-2 pr-2 font-mono font-semibold text-s-text">{q.key}</td>
                        <td className="py-2 pr-2 text-right text-sm font-semibold">
                          {q.ok ? <span className="text-s-ok">{text.match}</span> : <span className="text-s-bad">{text.noMatch}</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-3 text-s-muted">{text.rubric}</p>
              </div>
            )}

            {step >= 3 && (
              <div>
                <ul className="space-y-2">
                  {DEMO_QUESTIONS.map((q, i) => (
                    <li key={q.no} className={cn("flex items-center gap-3 rounded-xl border px-3 py-2", q.ok ? "border-[#2E9E5B]/40 bg-[#2E9E5B]/10" : "border-[#D93A2B]/50 bg-[#D93A2B]/10", animate && step === 3 && "animate-[fade-up_0.4s_both]")} style={animate && step === 3 ? { animationDelay: `${i * 180}ms` } : undefined}>
                      {q.ok ? <Check className="size-5 shrink-0 text-s-ok" aria-label={text.match} /> : <X className="size-5 shrink-0 text-s-bad" aria-label={text.noMatch} />}
                      <span className="w-8 shrink-0 font-semibold text-s-muted">Q{q.no}</span>
                      <span className="min-w-0 flex-1 font-mono text-s-text">
                        {q.written}
                        {!q.ok && <span className="ml-2 text-sm text-s-muted">→ {q.key}</span>}
                      </span>
                      <span className="font-semibold text-s-text">{q.ok ? 1 : 0} / 1</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 rounded-xl border border-dashed border-[#FFB347]/50 p-3">
                  <p className="text-sm font-semibold uppercase tracking-wider text-s-accent-2">{text.feedbackTitle}</p>
                  <p className="mt-1 text-s-text">{text.feedback}</p>
                </div>
              </div>
            )}
          </div>

          <div className={cn("mt-5 flex flex-wrap items-center gap-3 rounded-xl border p-4 transition-colors", approved ? "border-[#2E9E5B]/50 bg-[#2E9E5B]/10" : "border-s-border bg-s-bg-2/60")} aria-live="polite">
            <div className="flex-1">
              <p className="text-sm font-semibold uppercase tracking-wider text-s-muted">{text.resultTitle}</p>
              <p className="font-display text-2xl font-bold text-s-text">{step >= 3 ? `${DEMO_TOTAL} / ${DEMO_MAX}` : `– / ${DEMO_MAX}`}</p>
              <p className={cn("text-sm font-semibold", approved ? "text-s-ok" : "text-s-muted")}>{approved ? text.resultApproved : text.resultPending}</p>
            </div>
            {step === last && !approved && (
              <button
                type="button"
                onClick={() => {
                  setApproved(true);
                  setPlaying(false);
                }}
                className={pillClass("primary", "sm")}
              >
                <Check className="size-4" aria-hidden /> {text.approve}
              </button>
            )}
          </div>
          <p className="mt-3 text-sm text-s-muted">{text.sampleNote}</p>
        </div>
      </div>
    </div>
  );
}
