import Link from "next/link";
import type { ReactNode } from "react";
import { buttonClass } from "@/components/ui/button-class";

export function PageHeader({ title, intro, action }: { title: string; intro?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
        {intro && <p className="mt-1 max-w-2xl text-base text-muted">{intro}</p>}
      </div>
      {action}
    </div>
  );
}

export function Card({ children, className = "", title }: { children: ReactNode; className?: string; title?: string }) {
  return (
    <section className={`rounded-xl border border-line bg-paper p-4 sm:p-5 ${className}`}>
      {title && <h2 className="mb-3 text-lg font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

type Tone = "success" | "warning" | "danger" | "neutral" | "info";

/** Status in words and an icon, never colour alone (PRD 5). */
export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  const style: Record<Tone, string> = {
    success: "bg-success-bg text-success",
    warning: "bg-warning-bg text-warning",
    danger: "bg-danger-bg text-danger",
    neutral: "bg-cream text-ink",
    info: "bg-[#e6f0f8] text-navy",
  };
  const icon: Record<Tone, string> = { success: "✓", warning: "…", danger: "✕", neutral: "•", info: "i" };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-semibold ${style[tone]}`}>
      <span aria-hidden="true">{icon[tone]}</span>
      {children}
    </span>
  );
}

/** Every list says what to do next when it is empty (PRD 5). */
export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line bg-paper px-4 py-8 text-center">
      <p className="text-lg font-semibold text-navy">{title}</p>
      {body && <p className="mx-auto mt-1 max-w-md text-base text-muted">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function LinkButton({
  href,
  children,
  variant = "primary",
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary" | "ghost";
}) {
  return (
    <Link href={href} className={buttonClass(variant)}>
      {children}
    </Link>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warning" | "success"; children: ReactNode }) {
  const style = {
    info: "border-navy/20 bg-[#eef3f8] text-navy",
    warning: "border-warning/30 bg-warning-bg text-warning",
    success: "border-success/30 bg-success-bg text-success",
  }[tone];
  return <div className={`rounded-lg border px-4 py-3 text-base ${style}`}>{children}</div>;
}

export function StatTile({ label, value, href }: { label: string; value: string | number; href?: string }) {
  const body = (
    <>
      <span className="block text-sm font-medium text-muted">{label}</span>
      <span className="mt-1 block font-display text-3xl font-bold text-navy">{value}</span>
    </>
  );
  return href ? (
    <Link href={href} className="block rounded-xl border border-line bg-paper p-4 hover:border-navy">
      {body}
    </Link>
  ) : (
    <div className="rounded-xl border border-line bg-paper p-4">{body}</div>
  );
}
