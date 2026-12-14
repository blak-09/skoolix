"use client";

import { ToggleGroup } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Pick one of a few options, e.g. Week / Month, or Present / Absent / Late. */
export function Segmented<V extends string>({ value, onChange, options, label, className }: { value: V; onChange: (v: V) => void; options: { value: V; label: ReactNode; icon?: ReactNode }[]; label: string; className?: string }) {
  return (
    <ToggleGroup.Root
      type="single"
      value={value}
      onValueChange={(v) => v && onChange(v as V)}
      aria-label={label}
      className={cn("inline-flex rounded-[var(--radius-md)] border border-line-strong bg-cream p-1", className)}
    >
      {options.map((o) => (
        <ToggleGroup.Item
          key={o.value}
          value={o.value}
          className="inline-flex min-h-10 min-w-11 items-center justify-center gap-1.5 rounded-[var(--radius-sm)] px-3 text-sm font-semibold text-muted transition-colors hover:text-navy data-[state=on]:bg-surface data-[state=on]:text-navy data-[state=on]:shadow-soft [&_svg]:size-4"
        >
          {o.icon}
          {o.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
