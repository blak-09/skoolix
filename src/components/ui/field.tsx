"use client";

import { AlertCircle } from "lucide-react";
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { cloneElement, forwardRef, isValidElement, useId } from "react";
import { cn } from "@/lib/cn";

const control =
  "block w-full rounded-[var(--radius-md)] border border-line-strong bg-surface px-3.5 text-base text-ink placeholder:text-muted/80 transition-[border-color,box-shadow] hover:border-navy-300 focus:border-brand-600 focus:outline-none focus-visible:outline-none focus:ring-[3px] focus:ring-brand-200 aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger-bg disabled:bg-cream disabled:opacity-70";

/** A labelled form field with an optional hint and an inline error (read out by screen readers). */
export function Field({ label, hint, error, required, children, className, mark = true }: { label: ReactNode; hint?: ReactNode; error?: ReactNode; required?: boolean; children: ReactNode; className?: string; /** Show the red asterisk on required fields. Off where the form marks optional fields instead. */ mark?: boolean }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const child = isValidElement<Record<string, unknown>>(children)
    ? cloneElement(children, {
        id,
        required,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": [errId, hintId].filter(Boolean).join(" ") || undefined,
      })
    : children;
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block font-medium text-ink">
        {label}
        {required && mark && <span aria-hidden className="text-danger"> *</span>}
      </label>
      {child}
      {hint && !error && (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errId} className="flex items-center gap-1.5 text-sm font-medium text-danger">
          <AlertCircle className="size-4 shrink-0" aria-hidden />
          {error}
        </p>
      )}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...props }, ref) {
  return <input ref={ref} className={cn(control, "min-h-11", className)} {...props} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...props }, ref) {
  return <textarea ref={ref} className={cn(control, "min-h-24 py-2.5", className)} {...props} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, ...props }, ref) {
  return <select ref={ref} className={cn(control, "min-h-11 pr-9", className)} {...props} />;
});

/** A checkbox with its label; the whole row is tappable. */
export function Checkbox({ label, description, className, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode; description?: ReactNode }) {
  const id = useId();
  return (
    <div className={cn("flex items-start gap-3", className)}>
      <input id={id} type="checkbox" className="mt-0.5 size-6 shrink-0 cursor-pointer rounded accent-[var(--color-brand-600)]" aria-describedby={description ? `${id}-d` : undefined} {...props} />
      <label htmlFor={id} className="cursor-pointer">
        <span className="block font-medium text-ink">{label}</span>
        {description && (
          <span id={`${id}-d`} className="block text-sm text-muted">
            {description}
          </span>
        )}
      </label>
    </div>
  );
}
