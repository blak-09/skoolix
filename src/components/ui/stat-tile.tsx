import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";

/**
 * A number, shown at its final value straight away. (It used to count up from 0, which put
 * a moving number and the real one side by side, e.g. "22 / 80", and slowed reading.)
 */
export function CountUp({ value, suffix = "", format = formatNumber }: { value: number; suffix?: string; format?: (n: number) => string }) {
  return (
    <span className="tabular">
      {format(value)}
      {suffix}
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
