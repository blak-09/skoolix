"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

/**
 * Marks over the term: one bar per test round, one series, in the school's colour.
 * Few bars, so each carries its value; a hidden table gives the same numbers to screen readers.
 */
export function MarksTrend({ points, label, valueLabel }: { points: { label: string; percent: number }[]; label: string; valueLabel: string }) {
  const [hover, setHover] = useState<number | null>(null);
  if (points.length === 0) return null;
  return (
    <figure className="m-0">
      <div aria-hidden className="h-48 pt-7">
      <div className="relative flex h-full items-end gap-3 border-b border-line-strong px-1 pr-10 sm:gap-6">
        {/* Recessive guide lines at 50% and 100%. */}
        {[50, 100].map((g) => (
          <span key={g} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-line" style={{ bottom: `${g}%` }}>
            <span className="absolute -top-2.5 right-0 bg-surface pl-1 text-xs text-muted">{g}%</span>
          </span>
        ))}
        {points.map((p, i) => (
          <div
            key={p.label}
            className="relative flex h-full flex-1 flex-col items-center justify-end"
            onPointerEnter={() => setHover(i)}
            onPointerLeave={() => setHover(null)}
          >
            <span
              className={cn("relative w-full max-w-14 rounded-t-[4px] bg-brand-600 transition-[opacity,height] duration-500", hover !== null && hover !== i && "opacity-50")}
              style={{ height: `${Math.max(2, p.percent)}%` }}
            >
              <span className="absolute -top-6 left-1/2 -translate-x-1/2 font-display text-sm font-bold text-ink">{p.percent}%</span>
            </span>
          </div>
        ))}
      </div>
      </div>
      <div aria-hidden className="mt-2 flex gap-3 px-1 pr-10 sm:gap-6">
        {points.map((p) => (
          <span key={p.label} className="flex-1 truncate text-center text-sm text-muted">
            {p.label}
          </span>
        ))}
      </div>
      <figcaption className="sr-only">{label}</figcaption>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {points.map((p) => (
            <tr key={p.label}>
              <th scope="row">{p.label}</th>
              <td>
                {p.percent}% {valueLabel}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
