"use client";

import { Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/cn";

/** + and − for marks. Keyboard: arrow keys too. The value is announced on change. */
export function Stepper({ value, onChange, min = 0, max, step = 0.5, label, className }: { value: number; onChange: (v: number) => void; min?: number; max: number; step?: number; label: string; className?: string }) {
  const t = useTranslations("ui");
  const set = (v: number) => onChange(Math.min(max, Math.max(min, Math.round(v / step) * step)));
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("inline-flex items-center rounded-[var(--radius-md)] border border-line-strong bg-surface", className)}
      onKeyDown={(e) => {
        const delta = e.key === "ArrowUp" || e.key === "ArrowRight" ? step : e.key === "ArrowDown" || e.key === "ArrowLeft" ? -step : 0;
        if (delta) {
          e.preventDefault();
          set(value + delta);
        }
      }}
    >
      <button type="button" className="grid size-11 place-items-center rounded-l-[var(--radius-md)] text-navy hover:bg-navy-50 disabled:opacity-40" onClick={() => set(value - step)} disabled={value <= min} aria-label={t("decrease", { label })}>
        <Minus className="size-5" aria-hidden />
      </button>
      <output aria-live="polite" className="min-w-14 text-center font-display text-lg font-bold tabular text-navy">
        {value}
        <span className="text-sm font-medium text-muted">/{max}</span>
      </output>
      <button type="button" className="grid size-11 place-items-center rounded-r-[var(--radius-md)] text-navy hover:bg-navy-50 disabled:opacity-40" onClick={() => set(value + step)} disabled={value >= max} aria-label={t("increase", { label })}>
        <Plus className="size-5" aria-hidden />
      </button>
    </div>
  );
}
