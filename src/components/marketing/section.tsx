import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** One band of a marketing page: consistent spacing and width. */
export function Section({ id, tone = "plain", className, children, labelledBy }: { id?: string; tone?: "plain" | "paper" | "navy" | "teal"; className?: string; children: ReactNode; labelledBy?: string }) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      data-on-dark={tone === "navy" || tone === "teal" ? "" : undefined}
      className={cn(
        "scroll-mt-20 py-16 sm:py-20 lg:py-24",
        tone === "paper" && "bg-paper",
        tone === "navy" && "bg-navy text-navy-100",
        tone === "teal" && "bg-teal-800 text-teal-50",
        className,
      )}
    >
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">{children}</div>
    </section>
  );
}

/** Eyebrow, heading and lead paragraph at the top of a section. */
export function SectionHeading({ id, eyebrow, title, lead, align = "left", onDark, as: H = "h2", className, onTeal }: { onTeal?: boolean; id?: string; eyebrow?: ReactNode; title: ReactNode; lead?: ReactNode; align?: "left" | "center"; onDark?: boolean; as?: "h1" | "h2"; className?: string }) {
  return (
    <div className={cn("max-w-3xl", align === "center" && "mx-auto text-center", className)}>
      {eyebrow && <p className={cn("mb-3 text-sm font-semibold uppercase tracking-wider", onTeal ? "text-teal-100" : onDark ? "text-orange" : "text-teal-700")}>{eyebrow}</p>}
      <H id={id} className={cn("text-balance font-display font-bold tracking-tight", H === "h1" ? "text-4xl sm:text-5xl lg:text-6xl" : "text-3xl sm:text-4xl", onDark ? "text-white" : "text-navy")}>
        {title}
      </H>
      {lead && <p className={cn("mt-4 text-lg leading-relaxed", onDark ? "text-navy-100" : "text-body")}>{lead}</p>}
    </div>
  );
}

/** A visible label that says a figure or quote is not real yet. */
export function PlaceholderTag({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border border-dashed border-warning-border bg-warning-bg px-2.5 py-0.5 text-sm font-semibold uppercase tracking-wide text-warning", className)}>
      {children}
    </span>
  );
}

/** A small round check icon for bullet lists (decorative). */
export function CheckList({ items, onDark, className }: { items: string[]; onDark?: boolean; className?: string }) {
  return (
    <ul className={cn("space-y-3", className)}>
      {items.map((it) => (
        <li key={it} className="flex gap-3">
          <svg viewBox="0 0 20 20" className={cn("mt-1 size-5 shrink-0", onDark ? "text-orange" : "text-teal-700")} aria-hidden>
            <circle cx="10" cy="10" r="9" fill="currentColor" opacity="0.15" />
            <path d="M6 10.5l2.6 2.5L14 7.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>{it}</span>
        </li>
      ))}
    </ul>
  );
}
