"use client";

import { useRef } from "react";
import { cn } from "@/lib/cn";

/**
 * Six boxes for a one-time code. Typing moves forward, Backspace moves back,
 * pasting a whole code fills every box. Works with the phone's SMS autofill.
 */
export function OtpInput({ value, onChange, length = 6, label, invalid, autoFocus }: { value: string; onChange: (v: string) => void; length?: number; label: string; invalid?: boolean; autoFocus?: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length }, (_, i) => value[i] ?? "");
  const setAt = (i: number, d: string) => {
    const next = digits.slice();
    next[i] = d;
    onChange(next.join("").slice(0, length));
  };
  return (
    <fieldset>
      <legend className="sr-only">{label}</legend>
      <div className="flex gap-2 sm:gap-3">
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            value={d}
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            autoFocus={autoFocus && i === 0}
            aria-label={`${label} ${i + 1}/${length}`}
            aria-invalid={invalid || undefined}
            maxLength={length}
            className={cn(
              "size-12 rounded-[var(--radius-md)] border border-line-strong bg-surface text-center font-display text-2xl font-bold text-navy focus:border-brand-600 focus:outline-none focus:ring-[3px] focus:ring-brand-200 sm:size-14",
              invalid && "border-danger",
            )}
            onChange={(e) => {
              const raw = e.target.value.replace(/\D/g, "");
              if (raw.length > 1) {
                onChange((digits.slice(0, i).join("") + raw).slice(0, length));
                refs.current[Math.min(length - 1, i + raw.length)]?.focus();
                return;
              }
              setAt(i, raw);
              if (raw && i < length - 1) refs.current[i + 1]?.focus();
            }}
            onKeyDown={(e) => {
              if (e.key === "Backspace" && !d && i > 0) refs.current[i - 1]?.focus();
              if (e.key === "ArrowLeft" && i > 0) refs.current[i - 1]?.focus();
              if (e.key === "ArrowRight" && i < length - 1) refs.current[i + 1]?.focus();
            }}
          />
        ))}
      </div>
    </fieldset>
  );
}
