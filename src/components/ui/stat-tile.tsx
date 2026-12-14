"use client";

import { animate, useInView, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";

/** A number that counts up once when it scrolls into view (skipped for reduced motion). */
export function CountUp({ value, suffix = "", format = formatNumber }: { value: number; suffix?: string; format?: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!inView || reduce) return;
    const c = animate(0, value, { duration: 0.9, ease: [0.2, 0.7, 0.2, 1], onUpdate: (v) => setShown(Math.round(v)) });
    return () => c.stop();
  }, [inView, value, reduce]);
  // Screen readers get the real number at once; the animation is only visual.
  return (
    <span ref={ref} className="tabular">
      <span aria-hidden>
        {format(reduce ? value : shown)}
        {suffix}
      </span>
      <span className="sr-only">
        {format(value)}
        {suffix}
      </span>
    </span>
  );
}

export function StatTile({ label, value, suffix, format, hint, icon, tone = "default", className }: { label: string; value: number; suffix?: string; format?: (n: number) => string; hint?: ReactNode; icon?: ReactNode; tone?: "default" | "warning" | "success"; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-1 rounded-[var(--radius-lg)] border border-line bg-surface p-4 shadow-soft", className)}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-medium leading-snug text-muted">{label}</span>
        {icon && <span className={cn("shrink-0 [&_svg]:size-5", tone === "warning" ? "text-warning" : tone === "success" ? "text-success" : "text-brand-600")}>{icon}</span>}
      </div>
      <span className="font-display text-3xl font-bold text-navy">
        <CountUp value={value} suffix={suffix} format={format} />
      </span>
      {hint && <span className="text-sm text-muted">{hint}</span>}
    </div>
  );
}
