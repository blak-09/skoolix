"use client";

import { createContext, useActionState, useContext, useId, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { useTranslations } from "next-intl";
import type { ActionState } from "@/lib/action-state";
import { buttonClass } from "./button-class";

export { buttonClass };

type Action = (state: ActionState, formData: FormData) => Promise<ActionState>;

const FormStateContext = createContext<ActionState>({});

/**
 * A form wired to a server action. Shows the success or error message at the
 * top (announced to screen readers) and field errors under each field.
 */
export function ActionForm({
  action,
  children,
  className,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
}) {
  const [state, formAction] = useActionState(action, {});
  const t = useTranslations();
  return (
    <FormStateContext.Provider value={state}>
      <form action={formAction} className={className ?? "space-y-4"} noValidate>
        {state.message && (
          <p
            role={state.ok ? "status" : "alert"}
            className={`rounded-lg px-4 py-3 text-base ${
              state.ok ? "bg-success-bg text-success" : "bg-danger-bg text-danger"
            }`}
          >
            {t(state.message as never)}
          </p>
        )}
        {children}
      </form>
    </FormStateContext.Provider>
  );
}

export function useFormState(): ActionState {
  return useContext(FormStateContext);
}

const inputClass =
  "block w-full min-h-11 rounded-lg border border-line bg-paper px-3 py-2 text-base text-ink placeholder:text-muted focus:border-navy";

type FieldProps = {
  name: string;
  label: string;
  hint?: string;
  type?: string;
  defaultValue?: string;
  required?: boolean;
  autoComplete?: string;
  inputMode?: "text" | "email" | "numeric" | "tel";
  maxLength?: number;
  placeholder?: string;
  autoFocus?: boolean;
  accept?: string;
};

/** Labelled input with its hint and error written under it (PRD 5). */
export function Field({ name, label, hint, type = "text", ...rest }: FieldProps) {
  const id = useId();
  const t = useTranslations();
  const error = useFormState().fieldErrors?.[name];
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-err` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-base font-medium text-ink">
        {label}
        {rest.required && <span aria-hidden="true" className="text-danger"> *</span>}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={inputClass}
        {...rest}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} className="text-sm font-medium text-danger">
          {t(error as never)}
        </p>
      )}
    </div>
  );
}

export function SelectField({
  name,
  label,
  options,
  defaultValue,
  required,
  hint,
}: {
  name: string;
  label: string;
  options: { value: string; label: string }[];
  defaultValue?: string;
  required?: boolean;
  hint?: string;
}) {
  const id = useId();
  const t = useTranslations();
  const error = useFormState().fieldErrors?.[name];
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-base font-medium text-ink">
        {label}
        {required && <span aria-hidden="true" className="text-danger"> *</span>}
      </label>
      <select
        id={id}
        name={name}
        defaultValue={defaultValue}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
        className={inputClass}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {hint && !error && (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} className="text-sm font-medium text-danger">
          {t(error as never)}
        </p>
      )}
    </div>
  );
}

export function SubmitButton({
  children,
  variant = "primary",
  name,
  value,
}: {
  children: ReactNode;
  variant?: "primary" | "secondary" | "danger";
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  const t = useTranslations("states");
  return (
    <button type="submit" name={name} value={value} disabled={pending} aria-busy={pending} className={buttonClass(variant)}>
      {pending ? t("saving") : children}
    </button>
  );
}
