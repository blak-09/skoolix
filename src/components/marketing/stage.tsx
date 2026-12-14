import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * The website's building blocks for the dark "stage" look:
 * a section with grid and soft light, a badge, a big two-part headline, and pill buttons.
 * Colours come from the .site theme (dark or light), so these work in both.
 */

/** One section of the page, on the dark (or light) stage, with a faint grid and soft light at the top. */
export function Stage({ id, labelledBy, className, children, decor = true, width = "max-w-6xl" }: { id?: string; labelledBy?: string; className?: string; children: ReactNode; decor?: boolean; width?: string }) {
  return (
    <section id={id} aria-labelledby={labelledBy} className={cn("s-stage relative isolate scroll-mt-24 overflow-clip bg-s-bg py-20 sm:py-28", className)}>
      {decor && (
        <>
          <div aria-hidden className="s-aurora pointer-events-none absolute inset-x-0 top-0 -z-10 h-[36rem]" />
          <div aria-hidden className="s-grid pointer-events-none absolute inset-x-0 top-0 -z-10 h-[40rem]" />
        </>
      )}
      <div className={cn("mx-auto w-full px-5 sm:px-8", width)}>{children}</div>
    </section>
  );
}

/** A small pill with a gradient outline: "LABEL | short phrase". */
export function StageBadge({ label, children, className }: { label: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <p className={cn("s-grad-border inline-flex max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-full px-4 py-2 text-center", className)}>
      <span className="text-sm font-bold uppercase tracking-[0.12em] text-s-text">{label}</span>
      {children && (
        <>
          <span aria-hidden className="hidden h-4 w-px bg-s-border-strong sm:block" />
          <span className="text-base text-s-muted">{children}</span>
        </>
      )}
    </p>
  );
}

/** Badge, a large headline whose last words wear the brand gradient, and a calm lead. */
export function StageHeading({ id, badge, title, accent, lead, as: H = "h2", align = "center", className }: { id?: string; badge?: ReactNode; title: ReactNode; accent?: ReactNode; lead?: ReactNode; as?: "h1" | "h2"; align?: "center" | "left"; className?: string }) {
  return (
    <div className={cn("max-w-4xl", align === "center" ? "mx-auto text-center" : "", className)}>
      {badge && <div className="mb-6">{badge}</div>}
      <H id={id} className={cn("text-balance font-display font-bold tracking-tight", H === "h1" ? "text-[2.5rem] leading-[1.06] sm:text-6xl lg:text-7xl" : "text-[2.1rem] leading-[1.1] sm:text-5xl lg:text-[3.5rem]")}>
        {title}
        {accent && (
          <>
            {" "}
            <span className="s-grad-text block">{accent}</span>
          </>
        )}
      </H>
      {lead && <p className={cn("mt-6 max-w-2xl text-lg leading-relaxed text-s-muted sm:text-xl", align === "center" && "mx-auto")}>{lead}</p>}
    </div>
  );
}

const pillBase = "inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full px-6 text-base font-semibold transition-[transform,box-shadow,background-color,filter] duration-200 hover:-translate-y-0.5 active:translate-y-0 motion-reduce:hover:translate-y-0";

/** Class names for a pill button: "primary" (brand gradient, glow) or "secondary" (glass). */
export function pillClass(variant: "primary" | "secondary" = "primary", size: "sm" | "md" | "lg" = "md") {
  return cn(
    pillBase,
    size === "lg" && "min-h-14 px-7 text-lg",
    size === "sm" && "min-h-11 px-5",
    variant === "primary"
      ? "bg-[linear-gradient(90deg,#2BB8C4,#F28C28)] text-[#070D1B] shadow-[var(--s-glow-orange)] hover:brightness-110"
      : "border border-s-border-strong bg-s-glass text-s-text backdrop-blur hover:border-s-accent",
  );
}

/** A link styled as a pill button. Primary ones get an arrow. */
export function PillLink({ variant = "primary", size = "md", arrow = variant === "primary", icon, children, className, ...props }: ComponentProps<typeof Link> & { variant?: "primary" | "secondary"; size?: "sm" | "md" | "lg"; arrow?: boolean; icon?: ReactNode }) {
  return (
    <Link {...props} className={cn(pillClass(variant, size), className)}>
      {icon}
      {children}
      {arrow && <ArrowRight aria-hidden className="size-5" />}
    </Link>
  );
}
