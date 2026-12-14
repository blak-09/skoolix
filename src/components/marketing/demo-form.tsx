"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { cn } from "@/lib/cn";

/** All the form's words, passed from the server (mkt.form in the messages). */
export interface DemoFormText {
  name: string;
  role: string;
  roles: Record<"principal" | "owner" | "teacher" | "admin" | "other", string>;
  org: string;
  orgType: string;
  orgTypes: Record<"school" | "coaching", string>;
  city: string;
  phone: string;
  phoneHint: string;
  email: string;
  students: string;
  studentsOptions: Record<"lt200" | "200to500" | "500to1000" | "gt1000", string>;
  language: string;
  languages: Record<"en" | "hi", string>;
  message: string;
  consent: string;
  submit: string;
  submitQuote: string;
  sending: string;
  choose: string;
  errors: Record<"name" | "role" | "org" | "orgType" | "city" | "phone" | "email" | "students" | "consent" | "server", string>;
  successTitle: string;
  successBody: string;
  successDemoNote: string;
  optionalNote: string;
  again: string;
}

const schema = z.object({
  name: z.string().trim().min(2, "name").max(80, "name"),
  role: z.enum(["principal", "owner", "teacher", "admin", "other"], { message: "role" }),
  org: z.string().trim().min(2, "org").max(120, "org"),
  orgType: z.enum(["school", "coaching"], { message: "orgType" }),
  city: z.string().trim().min(2, "city").max(60, "city"),
  // Indian mobile: 10 digits starting 6 to 9; spaces, dashes and +91 are allowed while typing.
  phone: z.string().transform((v) => v.replace(/[\s-]/g, "").replace(/^(\+91|0)/, "")).pipe(z.string().regex(/^[6-9]\d{9}$/, "phone")),
  email: z.union([z.literal(""), z.email("email")]),
  students: z.enum(["lt200", "200to500", "500to1000", "gt1000"], { message: "students" }),
  language: z.enum(["en", "hi"]),
  message: z.string().max(1000).optional(),
  consent: z.literal(true, { message: "consent" }),
});
type FormIn = z.input<typeof schema>;
type FormOut = z.output<typeof schema>;

/**
 * Demo or quote request. Phase 2 is frontend only: submitting does NOT send anything yet.
 * BACKEND LATER: post to our own /api/demo-request (rate-limited, stored, never logged with personal data).
 */
export function DemoForm({ text, variant = "demo", defaultLanguage = "en" }: { text: DemoFormText; variant?: "demo" | "quote"; defaultLanguage?: "en" | "hi" }) {
  const [done, setDone] = useState<string | null>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", org: "", city: "", phone: "", email: "", message: "", language: defaultLanguage, consent: false as unknown as true },
    shouldFocusError: true,
  });
  // Move focus to the thank-you message so screen readers announce it.
  useEffect(() => {
    if (done) successRef.current?.focus();
  }, [done]);
  const err = (k: Exclude<keyof DemoFormText["errors"], "server">) => (errors[k] ? text.errors[k] : undefined);

  const onSubmit = async (v: FormOut) => {
    await new Promise((r) => setTimeout(r, 700)); // pretend network
    setDone(v.name.split(" ")[0]);
  };

  if (done) {
    return (
      <div ref={successRef} tabIndex={-1} role="status" className="rounded-[var(--radius-lg)] border border-success-border bg-success-bg p-6 focus:outline-none">
        <CheckCircle2 className="size-10 text-success" aria-hidden />
        <h2 className="mt-3 font-display text-2xl font-bold text-navy">{text.successTitle.replace("{name}", done)}</h2>
        <p className="mt-2 text-[17px] text-ink">{text.successBody}</p>
        <p className="mt-3 text-sm text-muted">{text.successDemoNote}</p>
        <Button
          variant="secondary"
          className="mt-5"
          onClick={() => {
            reset();
            setDone(null);
          }}
        >
          {text.again}
        </Button>
      </div>
    );
  }

  const radio = "flex min-h-11 flex-1 cursor-pointer items-center gap-2 rounded-[var(--radius-md)] border border-line-strong bg-surface px-3 has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-brand-200";

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-5 sm:grid-cols-2" aria-label={variant === "quote" ? text.submitQuote : text.submit} aria-describedby="form-optional-note">
      <p id="form-optional-note" className="text-base text-body sm:col-span-2">
        {text.optionalNote}
      </p>
      <Field mark={false} label={text.name} required error={err("name")}>
        <Input autoComplete="name" {...register("name")} />
      </Field>
      <Field mark={false} label={text.role} required error={err("role")}>
        <Select defaultValue="" {...register("role")}>
          <option value="" disabled>
            {text.choose}
          </option>
          {Object.entries(text.roles).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
      </Field>
      <Field mark={false} label={text.org} required error={err("org")} className="sm:col-span-2">
        <Input autoComplete="organization" {...register("org")} />
      </Field>
      <fieldset className="sm:col-span-2" aria-invalid={errors.orgType ? true : undefined} aria-describedby={errors.orgType ? "orgtype-err" : undefined}>
        <legend className="mb-1.5 font-medium text-ink">{text.orgType}</legend>
        <div className="flex flex-col gap-2 sm:flex-row">
          {Object.entries(text.orgTypes).map(([k, v]) => (
            <label key={k} className={radio}>
              <input type="radio" value={k} required className="size-5 accent-[var(--color-brand-600)]" {...register("orgType")} />
              {v}
            </label>
          ))}
        </div>
        {errors.orgType && (
          <p id="orgtype-err" className="mt-1.5 text-sm font-medium text-danger">
            {text.errors.orgType}
          </p>
        )}
      </fieldset>
      <Field mark={false} label={text.city} required error={err("city")}>
        <Input autoComplete="address-level2" {...register("city")} />
      </Field>
      <Field mark={false} label={text.students} required error={err("students")}>
        <Select defaultValue="" {...register("students")}>
          <option value="" disabled>
            {text.choose}
          </option>
          {Object.entries(text.studentsOptions).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
      </Field>
      <Field mark={false} label={text.phone} required hint={text.phoneHint} error={err("phone")}>
        <Input type="tel" inputMode="tel" autoComplete="tel-national" {...register("phone")} />
      </Field>
      <Field mark={false} label={text.email} error={err("email")}>
        <Input type="email" inputMode="email" autoComplete="email" {...register("email")} />
      </Field>
      <fieldset className="sm:col-span-2">
        <legend className="mb-1.5 font-medium text-ink">{text.language}</legend>
        <div className="flex gap-2">
          {Object.entries(text.languages).map(([k, v]) => (
            <label key={k} className={radio} lang={k}>
              <input type="radio" value={k} className="size-5 accent-[var(--color-brand-600)]" {...register("language")} />
              {v}
            </label>
          ))}
        </div>
      </fieldset>
      <Field mark={false} label={text.message} className="sm:col-span-2">
        <Textarea rows={3} maxLength={1000} {...register("message")} />
      </Field>
      <div className="sm:col-span-2">
        <Checkbox label={text.consent} aria-invalid={errors.consent ? true : undefined} {...register("consent")} />
        {errors.consent && <p className="mt-1.5 pl-9 text-sm font-medium text-danger">{text.errors.consent}</p>}
      </div>
      <div className={cn("sm:col-span-2")}>
        <Button type="submit" variant="cta" size="lg" loading={isSubmitting} className="w-full sm:w-auto">
          {isSubmitting ? text.sending : variant === "quote" ? text.submitQuote : text.submit}
        </Button>
      </div>
    </form>
  );
}
