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
  optionalNote: string;
  again: string;
}

import { schema } from "@/lib/leads";
import { submitLead } from "@/app/lead-actions";
type FormIn = z.input<typeof schema>;
type FormOut = z.output<typeof schema>;


export function DemoForm({ text, variant = "demo", defaultLanguage = "en" }: { text: DemoFormText; variant?: "demo" | "quote" | "school"; defaultLanguage?: "en" | "hi" }) {
  const school=variant==="school";
  const [done, setDone] = useState<string | null>(null);
  const [failure, setFailure] = useState("");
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
    setFailure("");
    if(!school && !v.features?.length)return setFailure("Select at least one feature.");
    try {
      const result = await submitLead(variant,v);
      if (result.id) setDone(result.id);
      else setFailure(result.error || "Please try again.");
    } catch { setFailure("We could not confirm your request. Please try again."); }
  };

  if (done) {
    return (
      <div ref={successRef} tabIndex={-1} role="status" className="rounded-[var(--radius-lg)] border border-success-border bg-success-bg p-6 focus:outline-none">
        <CheckCircle2 className="size-10 text-success" aria-hidden />
        <h2 className="mt-3 font-display text-2xl font-bold text-navy">Request received</h2>
        <p className="mt-2 text-[17px] text-ink">{school?"School registration is awaiting verification. Keep your reference below. Once approved, use the private admin code with your work email.":"Thank you for your interest in Skoolix AI. Your demo request has been received. Our team will contact you shortly."}</p>
        <p className="mt-3 text-sm text-muted">{done}</p>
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
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-5 sm:grid-cols-2" aria-label={school ? "Submit school registration" : variant === "quote" ? text.submitQuote : text.submit} aria-describedby="form-optional-note">
      <p id="form-optional-note" className="text-base text-body sm:col-span-2">
        {school?"Use the work email of the person who will manage this school. Only an approved administrator can activate access.":"A preferred date and time are requests. We will confirm availability separately."}
      </p>
      <Field mark={false} label={text.name} required error={err("name")}>
        <Input autoComplete="name" {...register("name")} />
      </Field>
      <Field mark={false} label={text.role} required error={err("role")}>
        <Select defaultValue="" {...register("role")}>
          <option value="" disabled>
            {text.choose}
          </option>
          {Object.entries({...text.roles,director:"Director",coaching_owner:"Coaching centre owner"}).filter(([key])=>!school||["admin","director","principal","owner","coaching_owner"].includes(key)).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
      </Field>
      <h3 className="mt-2 font-semibold text-navy sm:col-span-2">Institution details</h3>
      <Field mark={false} label={text.org} required error={err("org")} className="sm:col-span-2">
        <Input autoComplete="organization" {...register("org")} />
      </Field>
      <fieldset className="sm:col-span-2" aria-invalid={errors.orgType ? true : undefined} aria-describedby={errors.orgType ? "orgtype-err" : undefined}>
        <legend className="mb-1.5 font-medium text-ink">{text.orgType}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {Object.entries({...text.orgTypes,school:"Private school",government:"Government school",tuition:"Tuition centre",other:"Other"}).map(([k, v]) => (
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
      <Field label="State" required error={errors.state?"Enter a state.":undefined}><Input autoComplete="address-level1" {...register("state")}/></Field>
      <Field label="Teachers (optional)" error={errors.teachers?"Use a positive whole number.":undefined}><Input inputMode="numeric" {...register("teachers")}/></Field>
      <Field mark={false} label={text.students} required error={err("students")}>
        <Select defaultValue="" {...register("students")}>
          <option value="" disabled>
            {text.choose}
          </option>
          {Object.entries({lt100:"Less than 100","100to300":"100–300","301to500":"301–500","501to1000":"501–1000","1001to2000":"1001–2000",gt2000:"More than 2000"}).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
      </Field>
      <Field mark={false} label={text.phone} required hint={text.phoneHint} error={err("phone")}>
        <Input type="tel" inputMode="tel" autoComplete="tel-national" {...register("phone")} />
      </Field>
      <Field mark={false} label="Work email" required error={err("email")}>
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
      {!school && <><h3 className="font-semibold text-navy sm:col-span-2">Demo preferences</h3>
      <Field label="Demo mode" required><Select {...register("mode")}><option>Online</option><option>In-person</option></Select></Field>
      <Field label="Preferred time (IST)" error={errors.time?"Enter a valid time.":undefined}><Input type="time" {...register("time")}/></Field>
      <fieldset className="grid gap-2 sm:col-span-2 sm:grid-cols-2">
        <legend className="mb-2 font-semibold">Choose one or more features</legend>
        {["AI Homework Checking","AI Test Evaluation","Attendance Management","Parent Communication","Academic Reports","Complete School Management"].map(v=><label className={radio} key={v}><input type="checkbox" value={v} {...register("features")}/>{v}</label>)}
        {errors.features && <span role="alert">Select at least one feature.</span>}
      </fieldset>
      <Field label="Preferred demo date" error={errors.preferred ? "Choose a valid date." : undefined}><Input type="date" {...register("preferred")} /></Field></>}
      <Field label="Requirements" className="sm:col-span-2"><Textarea rows={2} maxLength={1000} {...register("requirements")} /></Field>
      {failure && <p className="sm:col-span-2 text-danger" role="alert">{failure}</p>}
      <Field mark={false} label={text.message} className="sm:col-span-2">
        <Textarea rows={3} maxLength={1000} {...register("message")} />
      </Field>
      <div className="sm:col-span-2">
        <Checkbox label={text.consent} aria-invalid={errors.consent ? true : undefined} {...register("consent")} />
        {errors.consent && <p className="mt-1.5 pl-9 text-sm font-medium text-danger">{text.errors.consent}</p>}
      </div>
      <div className={cn("sm:col-span-2")}>
        <Button type="submit" variant="cta" size="lg" loading={isSubmitting} className="w-full sm:w-auto">
          {isSubmitting ? text.sending : school ? "Submit school registration" : variant === "quote" ? text.submitQuote : text.submit}
        </Button>
      </div>
    </form>
  );
}
