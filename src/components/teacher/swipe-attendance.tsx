"use client";

import { Check, Clock, Undo2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { Button } from "@/components/ui/button";
import type { AttendanceStatus, Student } from "@/lib/api";
import { cn } from "@/lib/cn";

/** How far (px) or how fast (px/ms) a swipe must go to count. Shorter drags spring back. */
const DISTANCE = 96;
const SPEED = 0.55;
/** Two taps closer than this (ms) are a double tap: late. */
const DOUBLE_TAP = 320;

export interface SwipeRow {
  student: Student;
  /** For a subject period: what the class register said today. */
  register: AttendanceStatus | null;
}

const reducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * One child at a time, like a card stack: swipe right for present, left for absent,
 * double tap for late. The same three choices are big buttons and arrow keys, so
 * nobody has to swipe (WCAG 2.5.1 and 2.5.7). Undo goes back one child.
 */
export function SwipeAttendance({
  rows,
  marks,
  onMark,
  onUndo,
  onRestPresent,
}: {
  rows: SwipeRow[];
  marks: Record<string, AttendanceStatus | null>;
  onMark: (studentId: string, status: AttendanceStatus) => void;
  onUndo: (studentId: string) => void;
  onRestPresent: () => void;
}) {
  const t = useTranslations("teacher.att");
  const ts = useTranslations("status");
  // The children still to mark, in roll order. History lets Undo step back.
  const queue = rows.filter((r) => !marks[r.student.id]);
  const [history, setHistory] = useState<string[]>([]);
  const [drag, setDrag] = useState(0);
  const [leaving, setLeaving] = useState<AttendanceStatus | null>(null);
  const [announce, setAnnounce] = useState("");
  const start = useRef<{ x: number; y: number; t: number; id: number } | null>(
    null,
  );
  const lastTap = useRef(0);
  const card = useRef<HTMLDivElement>(null);
  // Whether the card had keyboard focus when it was marked, so the next card takes it.
  const keepFocus = useRef(false);
  const current = queue[0];
  const next = queue[1];
  const done = rows.length - queue.length;

  // Keep focus on the card as it changes, so keyboard and screen-reader users stay in place.
  useEffect(() => {
    if (current && keepFocus.current) card.current?.focus();
    keepFocus.current = false;
  }, [current]);

  if (!current) return null;

  const commit = (status: AttendanceStatus) => {
    if (leaving) return;
    const s = current.student;
    keepFocus.current = document.activeElement === card.current;
    const finish = () => {
      onMark(s.id, status);
      setHistory((h) => [...h, s.id]);
      setLeaving(null);
      setDrag(0);
      setAnnounce(t("announce", { name: s.name, status: ts(status) }));
    };
    navigator.vibrate?.(status === "late" ? [12, 60, 12] : 15);
    if (reducedMotion()) return finish();
    setLeaving(status);
    window.setTimeout(finish, 190);
  };

  const undo = () => {
    const last = history[history.length - 1];
    if (!last) return;
    setHistory((h) => h.slice(0, -1));
    onUndo(last);
    const s = rows.find((r) => r.student.id === last)!.student;
    setAnnounce(t("undone", { name: s.name }));
  };

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (leaving) return;
    start.current = {
      x: e.clientX,
      y: e.clientY,
      t: e.timeStamp,
      id: e.pointerId,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!start.current || start.current.id !== e.pointerId) return;
    setDrag(e.clientX - start.current.x);
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const s = start.current;
    start.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    const ms = Math.max(1, e.timeStamp - s.t);
    if (
      Math.abs(dx) >= DISTANCE ||
      (Math.abs(dx) > 30 && Math.abs(dx) / ms > SPEED)
    ) {
      lastTap.current = 0;
      return commit(dx > 0 ? "present" : "absent");
    }
    setDrag(0);
    // A tap that barely moved: two of them close together mean "late".
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10 && ms < 300) {
      if (e.timeStamp - lastTap.current < DOUBLE_TAP) {
        lastTap.current = 0;
        commit("late");
      } else lastTap.current = e.timeStamp;
    }
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const map: Record<string, AttendanceStatus> = {
      ArrowRight: "present",
      ArrowLeft: "absent",
      ArrowDown: "late",
      l: "late",
      L: "late",
    };
    if (map[e.key]) {
      e.preventDefault();
      commit(map[e.key]);
    } else if ((e.key === "z" || e.key === "Backspace") && history.length) {
      e.preventDefault();
      undo();
    }
  };

  const offset =
    leaving === "present" ? 520 : leaving === "absent" ? -520 : drag;
  const tilt = Math.max(-14, Math.min(14, offset / 22));
  const strength = Math.min(1, Math.abs(drag) / DISTANCE);
  const initials = current.student.name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("");

  return (
    <div data-swipe-deck className="space-y-4">
      <div className="flex items-center gap-3">
        <div
          className="h-2 flex-1 overflow-hidden rounded-full bg-line"
          role="progressbar"
          aria-label={t("progressLabel")}
          aria-valuemin={0}
          aria-valuemax={rows.length}
          aria-valuenow={done}
        >
          <div
            className="h-full rounded-full bg-brand-600 transition-[width] duration-300"
            style={{ width: `${(done / rows.length) * 100}%` }}
          />
        </div>
        <span className="shrink-0 text-sm font-semibold tabular-nums text-body">
          {t("progress", {
            n: Math.min(done + 1, rows.length),
            total: rows.length,
          })}
        </span>
      </div>

      <div className="relative mx-auto h-80 w-full max-w-sm select-none">
        {next && (
          <div
            aria-hidden
            className="absolute inset-0 translate-y-3 scale-[0.95] rounded-[var(--radius-lg)] border border-line bg-surface shadow-card"
          />
        )}
        <div
          ref={card}
          key={current.student.id}
          role="group"
          tabIndex={0}
          aria-roledescription={t("cardRole")}
          aria-label={t("cardLabel", {
            roll: current.student.rollNo,
            name: current.student.name,
          })}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={() => {
            start.current = null;
            setDrag(0);
          }}
          onKeyDown={key}
          className={cn(
            "absolute inset-0 flex cursor-grab touch-pan-y flex-col items-center justify-center gap-3 rounded-[var(--radius-lg)] border-2 bg-surface p-6 text-center shadow-raised outline-none focus-visible:ring-4 focus-visible:ring-brand-300 active:cursor-grabbing",
            drag > 20
              ? "border-success-border"
              : drag < -20
                ? "border-danger-border"
                : "border-line",
            (leaving || drag === 0) &&
              "transition-[transform,opacity] duration-200 ease-out",
            leaving && leaving !== "late" && "opacity-0",
          )}
          style={{
            transform: `translateX(${offset}px) rotate(${tilt}deg)${leaving === "late" ? " scale(0.9)" : ""}`,
          }}
        >
          {/* What a swipe will do, shown while dragging. Words, not only colour. */}
          <span
            aria-hidden
            className="absolute left-4 top-4 -rotate-12 rounded-[var(--radius-sm)] border-2 border-success px-2 py-1 font-display text-lg font-bold uppercase text-success"
            style={{ opacity: drag > 0 ? strength : 0 }}
          >
            {ts("present")}
          </span>
          <span
            aria-hidden
            className="absolute right-4 top-4 rotate-12 rounded-[var(--radius-sm)] border-2 border-danger px-2 py-1 font-display text-lg font-bold uppercase text-danger"
            style={{ opacity: drag < 0 ? strength : 0 }}
          >
            {ts("absent")}
          </span>
          {leaving === "late" && (
            <span
              aria-hidden
              className="absolute inset-x-0 top-6 font-display text-lg font-bold uppercase text-warning"
            >
              {ts("late")}
            </span>
          )}
          <span
            aria-hidden
            className="grid size-20 place-items-center rounded-full bg-brand-50 font-display text-3xl font-bold text-brand-700"
          >
            {initials}
          </span>
          <p className="font-display text-2xl font-bold leading-tight text-navy">
            {current.student.name}
          </p>
          <p className="text-body">
            {t("roll")} {current.student.rollNo}
          </p>
          {current.register && (
            <p
              className={cn(
                "rounded-full px-3 py-1 text-sm font-medium",
                current.register === "absent"
                  ? "bg-danger-bg text-danger"
                  : "bg-cream text-body",
              )}
            >
              {t("registerSays", { status: ts(current.register) })}
            </p>
          )}
        </div>
      </div>

      <p className="text-center text-sm text-muted">{t("swipeHint")}</p>

      <div className="grid grid-cols-3 gap-2">
        <Button
          variant="secondary"
          size="lg"
          className="border-danger-border px-2 text-danger"
          icon={<X aria-hidden />}
          onClick={() => commit("absent")}
        >
          {ts("absent")}
        </Button>
        <Button
          variant="secondary"
          size="lg"
          className="border-warning-border px-2 text-warning"
          icon={<Clock aria-hidden />}
          onClick={() => commit("late")}
        >
          {ts("late")}
        </Button>
        <Button
          variant="secondary"
          size="lg"
          className="border-success-border px-2 text-success"
          icon={<Check aria-hidden />}
          onClick={() => commit("present")}
        >
          {ts("present")}
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          variant="ghost"
          icon={<Undo2 aria-hidden />}
          onClick={undo}
          disabled={history.length === 0}
        >
          {t("undo")}
        </Button>
        <Button variant="ghost" onClick={onRestPresent}>
          {t("restPresent", { n: queue.length })}
        </Button>
      </div>

      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </div>
  );
}
