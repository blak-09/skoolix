import { cn } from "@/lib/cn";

/** The Skoolix mark: a rounded square, a sun (the orange dot) and an open-book arc. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn("size-9 shrink-0", className)} aria-hidden>
      <rect width="48" height="48" rx="12" fill="#15707A" />
      <circle cx="24" cy="19" r="7" fill="#F28C28" />
      <path d="M10 34c5-6 9-8 14-8s9 2 14 8" fill="none" stroke="#FBFBF8" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** `site`: follows the website theme (dark or light). */
export function Logo({ className, onDark, site }: { className?: string; onDark?: boolean; site?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className={cn("whitespace-nowrap font-display text-xl font-bold tracking-tight", site ? "text-s-text" : onDark ? "text-white" : "text-navy")}>
        Skoolix <span className={site ? "text-s-accent" : onDark ? "text-orange" : "text-teal-700"}>AI</span>
      </span>
    </span>
  );
}
