"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

/**
 * A few bars over time, one series, in the school's colour. Each bar carries its
 * value, an optional dashed line marks a limit (e.g. the monthly cap), and a
 * hidden table gives the same numbers to screen readers.
 */
export function BarTrend({
  points,
  label,
  format,
  limit,
}: {
  points: { label: string; value: number; note?: string }[];
  label: string;
  format: (n: number) => string;
  limit?: { value: number; label: string };
}) {
  const [hover, setHover] = useState<number | null>(null);
  if (points.length === 0) return null;
  const max =
    Math.max(1, limit?.value ?? 0, ...points.map((p) => p.value)) * 1.08;
  return (
    <figure className="m-0">
      <div aria-hidden className="h-52 pt-7">
        <div className="relative flex h-full items-end gap-2 border-b border-line-strong px-1 sm:gap-5">
          {limit && (
            <span
              className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-orange-400"
              style={{ bottom: `${(limit.value / max) * 100}%` }}
            >
              <span className="absolute -top-6 right-0 bg-surface px-1 text-xs font-semibold text-orange-700">
                {limit.label}
              </span>
            </span>
          )}
          {points.map((p, i) => (
            <div
              key={p.label}
              className="relative flex h-full min-w-0 flex-1 flex-col items-center justify-end"
              onPointerEnter={() => setHover(i)}
              onPointerLeave={() => setHover(null)}
            >
              <span
                className={cn(
                  "relative w-full max-w-14 rounded-t-[4px] bg-brand-600 transition-[opacity,height] duration-500",
                  hover !== null && hover !== i && "opacity-50",
                )}
                style={{ height: `${Math.max(1.5, (p.value / max) * 100)}%` }}
              >
                <span
                  className={cn(
                    "absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap font-display text-xs font-bold text-ink sm:text-sm",
                    hover !== null && hover !== i && "max-sm:hidden",
                  )}
                >
                  {format(p.value)}
                </span>
              </span>
              {hover === i && p.note && (
                <span className="absolute bottom-full z-10 mb-8 whitespace-nowrap rounded-[var(--radius-sm)] bg-navy px-2 py-1 text-xs text-white shadow-raised">
                  {p.note}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
      <div aria-hidden className="mt-2 flex gap-2 px-1 sm:gap-5">
        {points.map((p) => (
          <span
            key={p.label}
            className="min-w-0 flex-1 truncate text-center text-sm text-muted"
          >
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
                {format(p.value)}
                {p.note ? ` · ${p.note}` : ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
