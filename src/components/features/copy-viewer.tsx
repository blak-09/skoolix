"use client";

import { CheckCircle2, ChevronLeft, ChevronRight, CircleMinus, Eye, EyeOff, Maximize, MinusCircle, XCircle, ZoomIn, ZoomOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import type { QuestionResult, SheetPage, Verdict } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { IconButton } from "@/components/ui/button";
import { SheetImage } from "./sheet-image";

const MIN = 1;
const MAX = 4;

/**
 * The hero component: a checked answer sheet with red marks.
 * Zoom with the buttons, mouse wheel, pinch or + / − keys; drag to move when zoomed.
 * Clicking a mark selects its question (and the question list can select a mark).
 */
export function CopyViewer({
  pages,
  studentName,
  activeQ,
  onSelectQ,
  className,
}: {
  pages: SheetPage[];
  studentName: string;
  activeQ?: number | null;
  onSelectQ?: (q: number) => void;
  className?: string;
}) {
  const t = useTranslations("viewer");
  const [pageIdx, setPageIdx] = useState(0);
  const [marks, setMarks] = useState(true);
  const [view, setView] = useState({ s: 1, x: 0, y: 0 });
  const box = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; s: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const clamp = useCallback((v: { s: number; x: number; y: number }) => {
    const el = box.current;
    const s = Math.min(MAX, Math.max(MIN, v.s));
    if (!el || s === 1) return { s, x: 0, y: 0 };
    const maxX = (el.clientWidth * (s - 1)) / 2;
    const maxY = (el.clientHeight * (s - 1)) / 2;
    return { s, x: Math.min(maxX, Math.max(-maxX, v.x)), y: Math.min(maxY, Math.max(-maxY, v.y)) };
  }, []);

  const zoomBy = useCallback((factor: number) => setView((v) => clamp({ ...v, s: v.s * factor })), [clamp]);

  // Mouse wheel zoom (needs a non-passive listener so the page does not scroll).
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomBy]);

  const page = pages[pageIdx];
  if (!page) return null;

  return (
    <div className={cn("flex flex-col overflow-hidden rounded-[var(--radius-lg)] border border-line bg-[#E9E4D6]", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-2 py-1">
        <div className="flex items-center">
          <IconButton label={t("zoomOut")} onClick={() => zoomBy(1 / 1.3)} disabled={view.s <= MIN}>
            <ZoomOut aria-hidden />
          </IconButton>
          <span className="w-12 text-center text-sm font-semibold tabular text-navy" aria-live="polite">
            {Math.round(view.s * 100)}%
          </span>
          <IconButton label={t("zoomIn")} onClick={() => zoomBy(1.3)} disabled={view.s >= MAX}>
            <ZoomIn aria-hidden />
          </IconButton>
          <IconButton label={t("fit")} onClick={() => setView({ s: 1, x: 0, y: 0 })}>
            <Maximize aria-hidden />
          </IconButton>
        </div>
        <div className="flex items-center gap-1">
          {pages.length > 1 && (
            <div className="flex items-center">
              <IconButton label={t("prevPage")} disabled={pageIdx === 0} onClick={() => setPageIdx((i) => i - 1)}>
                <ChevronLeft aria-hidden />
              </IconButton>
              <span className="text-sm font-medium text-ink">{t("pageOf", { n: pageIdx + 1, total: pages.length })}</span>
              <IconButton label={t("nextPage")} disabled={pageIdx === pages.length - 1} onClick={() => setPageIdx((i) => i + 1)}>
                <ChevronRight aria-hidden />
              </IconButton>
            </div>
          )}
          <button
            type="button"
            aria-pressed={marks}
            onClick={() => setMarks((m) => !m)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-md)] px-3 text-sm font-semibold text-navy hover:bg-navy-50"
          >
            {marks ? <Eye className="size-4" aria-hidden /> : <EyeOff className="size-4" aria-hidden />}
            {t("marks")}
          </button>
        </div>
      </div>

      <div
        ref={box}
        tabIndex={0}
        role="region"
        aria-label={t("region", { name: studentName })}
        className={cn("relative touch-none overflow-hidden focus-visible:outline-offset-[-3px]", view.s > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in")}
        onDoubleClick={() => setView((v) => (v.s > 1 ? { s: 1, x: 0, y: 0 } : clamp({ ...v, s: 2 })))}
        onKeyDown={(e) => {
          if (e.key === "+" || e.key === "=") zoomBy(1.3);
          if (e.key === "-") zoomBy(1 / 1.3);
          if (e.key === "0") setView({ s: 1, x: 0, y: 0 });
          const step = 40;
          if (view.s > 1 && e.key.startsWith("Arrow")) {
            e.preventDefault();
            setView((v) => clamp({ ...v, x: v.x + (e.key === "ArrowLeft" ? step : e.key === "ArrowRight" ? -step : 0), y: v.y + (e.key === "ArrowUp" ? step : e.key === "ArrowDown" ? -step : 0) }));
          }
        }}
        onPointerDown={(e) => {
          (e.target as Element).setPointerCapture?.(e.pointerId);
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          setDragging(true);
          if (pointers.current.size === 2) {
            const [a, b] = [...pointers.current.values()];
            pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), s: view.s };
          }
        }}
        onPointerMove={(e) => {
          const prev = pointers.current.get(e.pointerId);
          if (!prev) return;
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (pointers.current.size === 2 && pinch.current) {
            const [a, b] = [...pointers.current.values()];
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            setView((v) => clamp({ ...v, s: pinch.current!.s * (d / pinch.current!.d) }));
          } else if (pointers.current.size === 1 && view.s > 1) {
            setView((v) => clamp({ ...v, x: v.x + e.clientX - prev.x, y: v.y + e.clientY - prev.y }));
          }
        }}
        onPointerUp={(e) => {
          pointers.current.delete(e.pointerId);
          if (pointers.current.size < 2) pinch.current = null;
          if (pointers.current.size === 0) setDragging(false);
        }}
        onPointerCancel={(e) => {
          pointers.current.delete(e.pointerId);
          if (pointers.current.size === 0) setDragging(false);
        }}
      >
        <div style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})`, transformOrigin: "center", transition: dragging ? "none" : "transform 0.15s ease-out" }}>
          <SheetImage page={page} showAnnotations={marks} activeQ={activeQ} onSelectQ={onSelectQ} title={t("sheetTitle", { name: studentName, n: page.pageNo })} />
        </div>
      </div>
    </div>
  );
}

const VERDICT: Record<Verdict, { icon: typeof CheckCircle2; className: string }> = {
  correct: { icon: CheckCircle2, className: "text-success" },
  partial: { icon: CircleMinus, className: "text-warning" },
  wrong: { icon: XCircle, className: "text-danger" },
  unanswered: { icon: MinusCircle, className: "text-muted" },
};

/** Marks per question, beside the copy. Selecting one highlights it on the sheet. */
export function QuestionMarksList({
  results,
  finalMarks,
  activeQ,
  onSelectQ,
  showFeedback = true,
}: {
  results: QuestionResult[];
  /** Teacher-approved marks, when they differ from the AI. */
  finalMarks?: Record<number, number>;
  activeQ?: number | null;
  onSelectQ?: (q: number) => void;
  showFeedback?: boolean;
}) {
  const t = useTranslations("viewer");
  const tv = useTranslations("verdict");
  return (
    <ul className="divide-y divide-line">
      {results.map((r) => {
        const v = VERDICT[r.verdict];
        const marks = finalMarks?.[r.qNo] ?? r.marks;
        const active = activeQ === r.qNo;
        return (
          <li key={r.qNo}>
            <button
              type="button"
              aria-pressed={active}
              onClick={() => onSelectQ?.(r.qNo)}
              className={cn("flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-brand-50", active && "bg-brand-50")}
            >
              <v.icon className={cn("mt-0.5 size-5 shrink-0", v.className)} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold text-navy">
                    {t("question", { n: r.qNo })} <span className="sr-only">{tv(r.verdict)}</span>
                  </span>
                  <span className="font-display font-bold tabular text-navy">
                    {marks}/{r.max}
                  </span>
                </span>
                {showFeedback && r.feedback && <span className="mt-0.5 block text-sm text-body">{r.feedback}</span>}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
