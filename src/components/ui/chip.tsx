"use client";

import { Check } from "lucide-react";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

/** A filter or choice chip. `selected` is announced to screen readers. */
export function Chip({ selected, className, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors",
        selected ? "border-brand-600 bg-brand-600 text-white" : "border-line-strong bg-surface text-navy hover:border-brand-300 hover:bg-brand-50",
        className,
      )}
      {...props}
    >
      {selected && <Check className="size-4" aria-hidden />}
      {children}
    </button>
  );
}
