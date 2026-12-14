"use client";

import { ArrowRight, Info, Palette, Smartphone } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { OtpInput } from "@/components/ui/otp-input";
import { toast } from "@/components/ui/toast";
import { ApiError, isMobile, requestOtp, verifySignIn } from "@/lib/api";
import type { Role } from "@/lib/api/types";
import { DEMO } from "@/lib/fixtures/ids";
import { useDemo } from "@/lib/demo/settings";

const ROLES = ["parent", "teacher", "admin"] as const;

/**
 * Sign in with a mobile number and a one-time code (FAKE in this phase), or open
 * the demo straight away as one of the sample people.
 * BACKEND: Supabase phone OTP through our own domain, with rate limits.
 */
export function SignInScreen() {
  const t = useTranslations("signIn");
  const router = useRouter();
  const set = useDemo((s) => s.set);
  const [phone, setPhone] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const open = (role: Role) => {
    set({ role, childId: DEMO.childIds[0] });
    router.push(`/${role}`);
  };

  const send = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);
    if (!isMobile(phone)) return setError(t("phoneError"));
    setBusy(true);
    try {
      const r = await requestOtp(phone);
      setSentTo(r.sentTo);
      setWait(30);
    } catch {
      setError(t("phoneError"));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const r = await verifySignIn(phone, otp);
      open(r.role);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "";
      setError(msg === "no_account" ? t("noAccount") : msg === "pending" ? t("pending") : t("otpError"));
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,28rem)_1fr] lg:gap-12">
      <Card className="p-5 sm:p-7">
        {!sentTo ? (
          <form onSubmit={send} noValidate className="space-y-5">
            <div>
              <h1 className="text-3xl font-bold">{t("title")}</h1>
              <p className="mt-2 text-body">{t("intro")}</p>
            </div>
            <Field label={t("phone")} hint={t("phoneHint")} error={error ?? undefined} required>
              <Input type="tel" inputMode="numeric" autoComplete="tel-national" value={phone} onChange={(e) => setPhone(e.target.value)} className="min-h-12 text-lg" />
            </Field>
            <Button type="submit" block size="lg" loading={busy} icon={<Smartphone aria-hidden />}>
              {t("sendOtp")}
            </Button>
          </form>
        ) : (
          <form onSubmit={verify} noValidate className="space-y-5">
            <div>
              <h1 className="text-3xl font-bold">
                {t("otpTitle")}
              </h1>
              <p className="mt-2 text-body">{t("otpIntro", { phone: sentTo })}</p>
            </div>
            <OtpInput value={otp} onChange={setOtp} label={t("otpLabel")} invalid={!!error} autoFocus />
            {error && (
              <p role="alert" className="font-medium text-danger">
                {error}
              </p>
            )}
            <Button type="submit" block size="lg" loading={busy} disabled={otp.length !== 6}>
              {t("verify")}
            </Button>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                variant="ghost"
                size="compact"
                onClick={() => {
                  setSentTo(null);
                  setOtp("");
                  setError(null);
                }}
              >
                {t("changeNumber")}
              </Button>
              <Button
                variant="ghost"
                size="compact"
                disabled={wait > 0}
                onClick={async () => {
                  await send();
                  toast(t("resent"));
                }}
              >
                {wait > 0 ? t("resendIn", { s: wait }) : t("resend")}
              </Button>
            </div>
          </form>
        )}
        <p className="mt-5 flex gap-2 rounded-[var(--radius-md)] bg-cream p-3 text-sm text-body">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t("demoNote")}
        </p>
        <p className="mt-5 border-t border-line pt-5 text-body">
          {t("newParent")}{" "}
          <Link href="/join" className="font-semibold text-brand-700 underline underline-offset-4">
            {t("joinLink")}
          </Link>
        </p>
      </Card>

      <section aria-labelledby="explore">
        <h2 id="explore" className="text-2xl font-bold">
          {t("exploreTitle")}
        </h2>
        <p className="mt-2 text-body">{t("exploreIntro")}</p>
        <ul className="mt-5 grid gap-3">
          {ROLES.map((r) => (
            <li key={r}>
              <button
                type="button"
                onClick={() => open(r)}
                className="group flex w-full items-center justify-between gap-4 rounded-[var(--radius-lg)] border border-line bg-surface p-4 text-left shadow-soft transition-shadow hover:shadow-raised"
              >
                <span>
                  <span className="block font-display text-lg font-bold text-navy">{t(`roles.${r}.title`)}</span>
                  <span className="mt-0.5 block text-sm text-body">{t(`roles.${r}.body`)}</span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-teal-700">
                  {t("open")} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </span>
              </button>
            </li>
          ))}
        </ul>
        <Link href="/styleguide" className={buttonVariants({ variant: "ghost", className: "mt-4" })}>
          <Palette aria-hidden /> {t("styleguide")}
        </Link>
      </section>
    </div>
  );
}
