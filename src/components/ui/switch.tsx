"use client";

import { Switch as S } from "radix-ui";
import type { ReactNode } from "react";
import { useId } from "react";
import { cn } from "@/lib/cn";

/** An on/off switch with its label (the whole row is tappable). */
export function Switch({ checked, onChange, label, description, disabled, className }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: ReactNode; disabled?: boolean; className?: string }) {
  const id = useId();
  return (
    <div className={cn("flex min-h-11 items-center justify-between gap-4", className)}>
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        <span className="block font-medium text-ink">{label}</span>
        {description && <span id={`${id}-d`} className="block text-sm text-muted">{description}</span>}
      </label>
      <S.Root
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        disabled={disabled}
        aria-describedby={description ? `${id}-d` : undefined}
        className="relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border-2 border-transparent bg-line-strong transition-colors data-[state=checked]:bg-brand-600 disabled:opacity-50"
      >
        <S.Thumb className="block size-6 rounded-full bg-white shadow-soft transition-transform data-[state=checked]:translate-x-5" />
      </S.Root>
    </div>
  );
}
