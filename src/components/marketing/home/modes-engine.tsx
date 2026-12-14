"use client";

import { BellRing, Camera, CheckCircle2, ClipboardCheck, FileText, ListChecks, Lock, Sparkles } from "lucide-react";
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";

type Mode = "homework" | "tests";
type ModeText = { core: string; photo: string; copy: string; parent: string; exceptions: string; marks: string };

export interface EngineText {
  tabsLabel: string;
  inputs: string;
  outputs: string;
  core: string;
  photo: string;
  copy: string;
  parent: string;
  exceptions: string;
  marks: string;
  homework: ModeText;
  tests: ModeText;
  locked: string;
  lockedText: string;
  off: string;
  modes: Record<Mode, { label: string; title: string; points: string[]; badge: string }>;
}

/** What is in use in each mode. Everything else is dimmed. */
const ACTIVE: Record<Mode, { photo: boolean; copy: boolean; parent: boolean; exceptions: boolean; marks: boolean }> = {
  homework: { photo: true, copy: false, parent: true, exceptions: true, marks: false },
  tests: { photo: false, copy: true, parent: true, exceptions: true, marks: true },
};

/**
 * "The engine": one checking core, two sets of rules.
 * Homework: AI checks, parents hear at once, the teacher sees only exceptions.
 * Tests: AI only suggests; a locked "teacher approves" step stands before anything reaches parents.
 */
export function ModesEngine({ text }: { text: EngineText }) {
  const [mode, setMode] = useState<Mode>("homework");
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const order: Mode[] = ["homework", "tests"];
  const onKey = (e: KeyboardEvent) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const i = order.indexOf(mode);
    const next = e.key === "Home" ? 0 : e.key === "End" ? order.length - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + order.length) % order.length;
    setMode(order[next]);
    tabs.current[next]?.focus();
  };
  const m = text[mode];
  const on = ACTIVE[mode];
  const info = text.modes[mode];

  return (
    <div className="mt-12">
      <div role="tablist" aria-label={text.tabsLabel} className="mx-auto flex w-fit rounded-full border border-s-border-strong bg-s-glass p-1" onKeyDown={onKey}>
        {order.map((k, i) => (
          <button
            key={k}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            role="tab"
            id={`engine-tab-${k}`}
            aria-selected={mode === k}
            aria-controls="engine-panel"
            tabIndex={mode === k ? 0 : -1}
            onClick={() => setMode(k)}
            className={cn(
              "flex min-h-12 items-center gap-2 rounded-full px-5 text-base font-semibold transition-colors sm:px-7",
              mode === k ? "bg-[linear-gradient(90deg,#2BB8C4,#F28C28)] text-[#070D1B]" : "text-s-muted hover:text-s-text",
            )}
          >
            {k === "homework" ? <Sparkles className="size-5" aria-hidden /> : <ClipboardCheck className="size-5" aria-hidden />}
            {text.modes[k].label}
          </button>
        ))}
      </div>

      <div id="engine-panel" role="tabpanel" aria-labelledby={`engine-tab-${mode}`} className="mt-12">
        <div className="grid items-center gap-6 lg:grid-cols-[1fr_5rem_auto_5rem_1fr] lg:gap-0">
          {/* Inputs */}
          <Column label={text.inputs}>
            <Node icon={<Camera aria-hidden />} title={text.photo} detail={m.photo} active={on.photo} off={text.off} />
            <Node icon={<FileText aria-hidden />} title={text.copy} detail={m.copy} active={on.copy} off={text.off} />
          </Column>

          <Flow />

          {/* The core */}
          <div className="mx-auto flex max-w-xs flex-col items-center text-center">
            <div className="relative grid size-44 place-items-center sm:size-52">
              <div aria-hidden className="s-core-ring absolute inset-0 rounded-full" />
              <div aria-hidden className="absolute inset-3 rounded-full bg-s-bg-2 shadow-[inset_0_0_40px_rgb(43_184_196/0.25)]" />
              <div aria-hidden className="absolute inset-0 rounded-full shadow-[0_0_80px_-10px_rgb(43_184_196/0.55)]" />
              <span className="relative px-6 font-display text-lg font-bold leading-tight text-s-text">{text.core}</span>
            </div>
            <p key={mode} aria-live="polite" className="mt-5 animate-fade-up text-base text-s-muted">
              {m.core}
            </p>
          </div>

          <Flow />

          {/* Outputs, with the locked teacher step first in test mode */}
          <Column label={text.outputs}>
            {mode === "tests" && (
              <div key="locked" className="animate-fade-up rounded-[14px] border border-[#F28C28]/60 bg-[#F28C28]/10 p-4 shadow-[0_0_36px_-12px_rgb(242_140_40/0.8)]">
                <p className="flex items-center gap-2 font-semibold text-s-text">
                  <Lock className="size-5 text-s-accent-2" aria-hidden />
                  {text.locked}
                </p>
                <p className="mt-1 text-base text-s-muted">{text.lockedText}</p>
              </div>
            )}
            <Node icon={<BellRing aria-hidden />} title={text.parent} detail={m.parent} active={on.parent} off={text.off} highlight={mode === "tests"} />
            <Node icon={<ListChecks aria-hidden />} title={text.exceptions} detail={m.exceptions} active={on.exceptions} off={text.off} />
            <Node icon={<CheckCircle2 aria-hidden />} title={text.marks} detail={m.marks} active={on.marks} off={text.off} />
          </Column>
        </div>

        {/* The rules for this mode, in words */}
        <div key={mode} className="s-glass mx-auto mt-12 max-w-3xl animate-fade-up p-6 sm:p-8">
          <h3 className="font-display text-2xl font-bold sm:text-3xl">{info.title}</h3>
          <ul className="mt-5 space-y-3">
            {info.points.map((p) => (
              <li key={p} className="flex gap-3 text-lg text-s-muted">
                <CheckCircle2 className="mt-1 size-5 shrink-0 text-s-accent" aria-hidden />
                <span>{p}</span>
              </li>
            ))}
          </ul>
          <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-s-border-strong px-4 py-2 text-base font-semibold text-s-text">
            <CheckCircle2 className="size-5 text-s-accent-2" aria-hidden /> {info.badge}
          </p>
        </div>
      </div>
    </div>
  );
}

function Column({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-3 text-center text-sm font-bold uppercase tracking-[0.14em] text-s-muted lg:text-left">{label}</p>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

function Node({ icon, title, detail, active, off, highlight }: { icon: ReactNode; title: string; detail: string; active: boolean; off: string; highlight?: boolean }) {
  return (
    <div className={cn("s-glass flex gap-3 p-4 transition-[border-color,background-color] duration-300 [&_svg]:size-5", active ? (highlight ? "border-[#F28C28]/40" : "border-s-accent/40") : "border-dashed bg-transparent")}>
      <span className={cn("mt-0.5 shrink-0", active ? "text-s-accent" : "text-s-muted")}>{icon}</span>
      <div className="min-w-0">
        <p className={cn("font-semibold", active ? "text-s-text" : "text-s-muted")}>
          {title}
          {!active && <span className="sr-only"> ({off})</span>}
        </p>
        <p className="text-base text-s-muted">{detail}</p>
      </div>
    </div>
  );
}

/** A line with light travelling along it: across on wide screens, down on phones. */
function Flow() {
  return (
    <div aria-hidden className="flex justify-center lg:block">
      <div className="s-flow h-10 w-0.5 lg:h-0.5 lg:w-full" />
    </div>
  );
}
