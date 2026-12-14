import { cn } from "@/lib/cn";

/** A labelled progress bar. */
export function ProgressBar({ value, max = 100, label, showValue = true, tone = "brand", className }: { value: number; max?: number; label: string; showValue?: boolean; tone?: "brand" | "warning" | "danger" | "success"; className?: string }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  const bar = { brand: "bg-brand-600", warning: "bg-orange", danger: "bg-danger", success: "bg-success" }[tone];
  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex justify-between gap-2 text-sm">
        <span className="font-medium text-ink">{label}</span>
        {showValue && <span className="tabular font-semibold text-navy">{Math.round(pct)}%</span>}
      </div>
      <div role="progressbar" aria-label={label} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} className="h-2.5 overflow-hidden rounded-full bg-navy-50">
        <div className={cn("h-full rounded-full transition-[width] duration-700 ease-out", bar)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** A ring with the value in the middle, e.g. attendance 94%. */
export function ProgressRing({ value, max = 100, label, size = 96, children, className }: { value: number; max?: number; label: string; size?: number; children?: React.ReactNode; className?: string }) {
  const pct = Math.max(0, Math.min(1, value / max));
  const r = 42;
  const c = 2 * Math.PI * r;
  return (
    <div role="img" aria-label={`${label}: ${Math.round(pct * 100)}%`} className={cn("relative inline-grid place-items-center", className)} style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="10" className="stroke-navy-50" />
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="10" strokeLinecap="round" className="stroke-brand-600 transition-[stroke-dashoffset] duration-700" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} />
      </svg>
      <span className="relative font-display text-xl font-bold text-navy tabular" aria-hidden>
        {children ?? `${Math.round(pct * 100)}%`}
      </span>
    </div>
  );
}
