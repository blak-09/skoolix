import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * One band of an inner marketing page, in the website look: dark by default,
 * light when the visitor picks the light theme. Tones only change the shade of the band.
 */
export function Section({ id, tone = "plain", className, children, labelledBy }: { id?: string; tone?: "plain" | "paper" | "navy" | "teal"; className?: string; children: ReactNode; labelledBy?: string }) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn("s-stage scroll-mt-24 py-16 sm:py-20 lg:py-24", tone === "plain" ? "bg-s-bg" : tone === "paper" ? "bg-s-bg-2" : "bg-s-bg-3", className)}
    >
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">{children}</div>
    </section>
  );
}

/** Eyebrow, heading and lead paragraph at the top of a section. */
export function SectionHeading({ id, eyebrow, title, lead, align = "left", as: H = "h2", className }: { onTeal?: boolean; id?: string; eyebrow?: ReactNode; title: ReactNode; lead?: ReactNode; align?: "left" | "center"; onDark?: boolean; as?: "h1" | "h2"; className?: string }) {
  return (
    <div className={cn("max-w-3xl", align === "center" && "mx-auto text-center", className)}>
      {eyebrow && <p className="mb-3 text-sm font-bold uppercase tracking-[0.12em] text-s-accent">{eyebrow}</p>}
      <H id={id} className={cn("text-balance font-display font-bold tracking-tight text-s-text", H === "h1" ? "text-[2.5rem] leading-[1.08] sm:text-5xl lg:text-6xl" : "text-3xl sm:text-4xl")}>
        {title}
      </H>
      {lead && <p className="mt-5 text-lg leading-relaxed text-s-muted sm:text-xl">{lead}</p>}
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
export function CheckList({ items, className }: { items: string[]; onDark?: boolean; className?: string }) {
  return (
    <ul className={cn("space-y-3 text-s-text", className)}>
      {items.map((it) => (
        <li key={it} className="flex gap-3">
          <svg viewBox="0 0 20 20" className="mt-1 size-5 shrink-0 text-s-accent" aria-hidden>
            <circle cx="10" cy="10" r="9" fill="currentColor" opacity="0.15" />
            <path d="M6 10.5l2.6 2.5L14 7.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>{it}</span>
        </li>
      ))}
    </ul>
  );
}
