import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Card({ className, as: As = "section", ...props }: HTMLAttributes<HTMLElement> & { as?: "section" | "article" | "div" | "li" }) {
  return <As className={cn("rounded-[var(--radius-lg)] border border-line bg-surface shadow-card", className)} {...props} />;
}

export function CardHeader({ title, description, action, icon, className, level = 2 }: { title: ReactNode; description?: ReactNode; action?: ReactNode; icon?: ReactNode; className?: string; level?: 2 | 3 }) {
  const H = level === 2 ? "h2" : "h3";
  return (
    <div className={cn("flex items-start justify-between gap-3 px-5 pt-5", className)}>
      <div className="flex min-w-0 items-start gap-3">
        {icon && <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-[var(--radius-sm)] bg-brand-50 text-brand-700 [&_svg]:size-5">{icon}</span>}
        <div className="min-w-0">
          <H className="text-lg font-semibold">{title}</H>
          {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function CardBody({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-5 pb-5 pt-4", className)} {...props} />;
}
