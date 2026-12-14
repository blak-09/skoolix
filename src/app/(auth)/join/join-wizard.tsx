"use client";

import { CheckCircle2, Clock, ExternalLink, Info, School, ShieldCheck, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { StepDots } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, Field, Input } from "@/components/ui/field";
import { LoadingCard } from "@/components/ui/feedback";
import { OtpInput } from "@/components/ui/otp-input";
import { Segmented } from "@/components/ui/segmented";
import { ApiError, completeJoin, demoDecideJoin, isMobile, startJoin, verifyJoinOtp } from "@/lib/api";
import { useApiMutation, useJoinStatus, useOrg } from "@/lib/api/hooks";
import type { ParentLink } from "@/lib/api/types";
import { DEMO, PRIVACY_NOTICE_VERSION } from "@/lib/fixtures/ids";
import { useDemo } from "@/lib/demo/settings";
import { formatDate } from "@/lib/format";

/** Kept only for this browser tab, so a refresh on "request sent" still shows the status. */
const KEY = "skoolix-join-request";
type Rel = ParentLink["relationship"];

/**
 * Parent join: 1 school code + admission number, 2 OTP, 3 privacy notice and consent, 4 request sent.
 * A parent cannot send the request without ticking consent; the notice version and time are saved.
 * BACKEND: the same checks run on the server (rate-limited, no hint whether a child exists).
 */
export function JoinWizard() {
  const t = useTranslations("join");
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({ code: "", admissionNo: "", phone: "", name: "", relationship: "mother" as Rel });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof form | "otp" | "consent" | "form", string>>>({});
  const [school, setSchool] = useState<{ orgName: string; orgCity: string; sentTo: string } | null>(null);
  const [otp, setOtp] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [linkId, setLinkId] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const org = useOrg();

  useEffect(() => {
    const saved = sessionStorage.getItem(KEY);
    // Reading the browser store has to wait until after the first render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved) setLinkId(saved);
  }, []);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    heading.current?.focus();
  }, [step, linkId]);

  // Take the parent to the first field that needs fixing.
  useEffect(() => {
    if (errors.code || errors.admissionNo || errors.name || errors.phone) document.querySelector<HTMLElement>("main [aria-invalid=true]")?.focus();
  }, [errors]);

  const up = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const failed = () => setErrors({ form: t("error") });

  const submitDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (!form.code.trim()) errs.code = t("codeError");
    if (!form.admissionNo.trim()) errs.admissionNo = t("admissionError");
    if (form.name.trim().length < 2) errs.name = t("nameError");
    if (!isMobile(form.phone)) errs.phone = t("phoneError");
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      setSchool(await startJoin(form.code, form.admissionNo, form.phone));
      setStep(1);
    } catch (err) {
      if (err instanceof ApiError && err.message === "code") setErrors({ code: t("codeWrong") });
      else failed();
    } finally {
      setBusy(false);
    }
  };

  const submitOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      await verifyJoinOtp(otp);
      setStep(2);
    } catch (err) {
      if (err instanceof ApiError && err.message === "otp") setErrors({ otp: t("otpError") });
      else failed();
    } finally {
      setBusy(false);
    }
  };

  const submitConsent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agree) return setErrors({ consent: t("consentError") });
    setBusy(true);
    setErrors({});
    try {
      const r = await completeJoin({ ...form, noticeVersion: PRIVACY_NOTICE_VERSION, consent: true });
      sessionStorage.setItem(KEY, r.linkId);
      setLinkId(r.linkId);
    } catch {
      failed();
    } finally {
      setBusy(false);
    }
  };

  if (linkId) return <JoinStatusView linkId={linkId} headingRef={heading} onRestart={() => { sessionStorage.removeItem(KEY); setLinkId(null); setStep(0); setOtp(""); setAgree(false); }} />;

  const steps = [t("steps.details"), t("steps.verify"), t("steps.agree"), t("steps.sent")];
  return (
    <div className="mx-auto max-w-xl">
      <Card className="space-y-6 p-5 sm:p-7">
        <StepDots steps={steps} current={step} label={t("stepOf", { n: step + 1, total: 3 })} />
        {errors.form && (
          <p role="alert" className="rounded-[var(--radius-md)] bg-danger-bg p-3 font-medium text-danger">
            {errors.form}
          </p>
        )}

        {step === 0 && (
          <form onSubmit={submitDetails} noValidate className="space-y-5">
            <h1 ref={heading} tabIndex={-1} className="text-3xl font-bold focus:outline-none">
              {t("title")}
            </h1>
            <Field label={t("code")} hint={t("codeHint")} error={errors.code} required>
              <Input value={form.code} onChange={(e) => up("code", e.target.value.toUpperCase())} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
            </Field>
            <Field label={t("admission")} hint={t("admissionHint")} error={errors.admissionNo} required>
              <Input value={form.admissionNo} onChange={(e) => up("admissionNo", e.target.value)} autoComplete="off" spellCheck={false} />
            </Field>
            <Field label={t("name")} error={errors.name} required>
              <Input value={form.name} onChange={(e) => up("name", e.target.value)} autoComplete="name" />
            </Field>
            <div className="space-y-1.5">
              <p aria-hidden className="font-medium text-ink">
                {t("relationship")}
              </p>
              <Segmented<Rel>
                label={t("relationship")}
                value={form.relationship}
                onChange={(v) => up("relationship", v)}
                options={(["mother", "father", "guardian"] as const).map((v) => ({ value: v, label: t(`relationships.${v}`) }))}
              />
            </div>
            <Field label={t("phone")} hint={t("phoneHint")} error={errors.phone} required>
              <Input type="tel" inputMode="numeric" autoComplete="tel-national" value={form.phone} onChange={(e) => up("phone", e.target.value)} />
            </Field>
            <Button type="submit" block size="lg" loading={busy}>
              {t("sendOtp")}
            </Button>
            {org.data && (
              <p className="flex gap-2 rounded-[var(--radius-md)] bg-cream p-3 text-sm text-body">
                <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
                {t("demoNote", { code: org.data.joinCode, adm: org.data.type === "school" ? "S-1001" : "B-201" })}
              </p>
            )}
          </form>
        )}

        {step === 1 && school && (
          <form onSubmit={submitOtp} noValidate className="space-y-5">
            <p className="flex items-center gap-2 rounded-[var(--radius-md)] bg-brand-50 p-3 font-medium text-brand-800">
              <School className="size-5 shrink-0" aria-hidden />
              {t("foundSchool", { name: school.orgName, city: school.orgCity })}
            </p>
            <div>
              <h1 ref={heading} tabIndex={-1} className="text-3xl font-bold focus:outline-none">
                {t("otpTitle")}
              </h1>
              <p className="mt-2 text-body">{t("otpIntro", { phone: school.sentTo })}</p>
            </div>
            <OtpInput value={otp} onChange={setOtp} label={t("otpLabel")} invalid={!!errors.otp} autoFocus />
            {errors.otp && (
              <p role="alert" className="font-medium text-danger">
                {errors.otp}
              </p>
            )}
            <div className="flex gap-3">
              <Button variant="secondary" onClick={() => setStep(0)}>
                {t("back")}
              </Button>
              <Button type="submit" className="flex-1" loading={busy} disabled={otp.length !== 6}>
                {t("next")}
              </Button>
            </div>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={submitConsent} noValidate className="space-y-5">
            <h1 ref={heading} tabIndex={-1} className="flex items-center gap-2 text-2xl font-bold focus:outline-none sm:text-3xl">
              <ShieldCheck className="size-7 shrink-0 text-teal-700" aria-hidden />
              {t("noticeTitle")}
            </h1>
            <div className="rounded-[var(--radius-md)] border border-line bg-paper p-4">
              <ul className="list-disc space-y-2 pl-5 text-body">
                {(t.raw("notice") as string[]).map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
              <a href="/privacy" target="_blank" rel="noopener" className="mt-3 inline-flex min-h-11 items-center gap-1 font-semibold text-brand-700 underline underline-offset-4">
                {t("noticeLink")} <ExternalLink className="size-4" aria-hidden />
              </a>
              <p className="mt-1 text-sm text-muted">{t("draftNote")}</p>
            </div>
            <div>
              <Checkbox
                checked={agree}
                onChange={(e) => {
                  setAgree(e.target.checked);
                  if (e.target.checked) setErrors({});
                }}
                label={t("consent")}
                description={t("consentHint", { version: PRIVACY_NOTICE_VERSION })}
                aria-invalid={errors.consent ? true : undefined}
              />
              {errors.consent && (
                <p role="alert" className="mt-2 font-medium text-danger">
                  {errors.consent}
                </p>
              )}
            </div>
            <div className="flex gap-3">
              <Button variant="secondary" onClick={() => setStep(1)}>
                {t("back")}
              </Button>
              {/* Not disabled: a disabled button gives no reason. Pressing it without the tick explains why. */}
              <Button type="submit" variant="cta" className="flex-1" loading={busy}>
                {t("send")}
              </Button>
            </div>
          </form>
        )}
      </Card>
      <p className="mt-5 text-center text-body">
        {t("haveAccount")}{" "}
        <Link href="/sign-in" className="font-semibold text-brand-700 underline underline-offset-4">
          {t("signInLink")}
        </Link>
      </p>
    </div>
  );
}

function JoinStatusView({ linkId, headingRef, onRestart }: { linkId: string; headingRef: React.RefObject<HTMLHeadingElement | null>; onRestart: () => void }) {
  const t = useTranslations("join");
  const router = useRouter();
  const set = useDemo((s) => s.set);
  const status = useJoinStatus(linkId);
  const decide = useApiMutation(demoDecideJoin);

  if (status.isPending) return <LoadingCard className="mx-auto max-w-xl" />;
  if (status.isError) {
    // The request is gone (for example after the demo data was reset): start again.
    return (
      <Card className="mx-auto max-w-xl space-y-4 p-6">
        <p>{t("error")}</p>
        <Button onClick={onRestart}>{t("startAgain")}</Button>
      </Card>
    );
  }
  const s = status.data;
  const view = {
    pending: { icon: Clock, tone: "bg-warning-bg text-warning", title: t("sentTitle"), body: t("sentBody") },
    approved: { icon: CheckCircle2, tone: "bg-success-bg text-success", title: t("approvedTitle"), body: t("approvedBody") },
    rejected: { icon: XCircle, tone: "bg-danger-bg text-danger", title: t("rejectedTitle"), body: t("rejectedBody") },
  }[s.status];
  const Icon = view.icon;
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <Card className="space-y-5 p-6 text-center sm:p-8">
        <span aria-hidden className={`mx-auto grid size-16 place-items-center rounded-full ${view.tone}`}>
          <Icon className="size-8" />
        </span>
        <div role="status">
          <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-bold focus:outline-none">
            {view.title}
          </h1>
          <p className="mt-3 text-body">{view.body}</p>
        </div>
        {s.status === "pending" && (
          <p className="rounded-[var(--radius-md)] bg-paper p-3 text-sm text-body">
            <strong className="text-ink">{t("pendingTitle")}.</strong> {t("pendingBody", { org: s.orgName, date: formatDate(s.requestedAt) })}
          </p>
        )}
        {s.status === "approved" && (
          <Button
            size="lg"
            block
            onClick={() => {
              sessionStorage.removeItem(KEY);
              // Demo: the sample parent stands in for the new one.
              set({ role: "parent", childId: DEMO.childIds[0] });
              router.push("/parent");
            }}
          >
            {t("openApp")}
          </Button>
        )}
        {s.status === "rejected" && (
          <Button size="lg" block onClick={onRestart}>
            {t("startAgain")}
          </Button>
        )}
      </Card>
      {s.status === "pending" && (
        <section aria-labelledby="demo-next" className="rounded-[var(--radius-lg)] border-2 border-dashed border-line-strong p-4">
          <h2 id="demo-next" className="text-base font-semibold text-muted">
            {t("demoPreview")}
          </h2>
          <div className="mt-3 flex flex-wrap gap-3">
            <Button variant="secondary" loading={decide.isPending} onClick={() => decide.mutate([linkId, "approved"])}>
              {t("demoApprove")}
            </Button>
            <Button variant="ghost" disabled={decide.isPending} onClick={() => decide.mutate([linkId, "rejected"])}>
              {t("demoReject")}
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}
