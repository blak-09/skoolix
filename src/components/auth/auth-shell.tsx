"use client";

import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import type { ReactNode } from "react";
import { OrgBrand } from "@/components/layout/app-shell";
import { LanguageSwitch } from "@/components/marketing/language-switch";

/** The frame for sign-in and joining: the school's brand on top, one card in the middle. */
export function AuthShell({ children }: { children: ReactNode }) {
  const t = useTranslations("auth");
  const locale = useLocale();
  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <OrgBrand compact />
          <LanguageSwitch locale={locale} label={t("language")} />
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 focus:outline-none sm:px-6 sm:py-12">
        {children}
      </main>
      <footer className="border-t border-line px-4 py-5 text-center text-sm text-muted">
        <p>{t("sample")}</p>
        <p className="mt-2 flex justify-center gap-4">
          <Link href="/" className="underline underline-offset-4 hover:text-ink">{t("home")}</Link>
          <Link href="/privacy" className="underline underline-offset-4 hover:text-ink">{t("privacy")}</Link>
          <Link href="/terms" className="underline underline-offset-4 hover:text-ink">{t("terms")}</Link>
        </p>
      </footer>
    </div>
  );
}

/** A numbered progress line for multi-step flows. */
export function StepDots({ steps, current, label }: { steps: string[]; current: number; label: string }) {
  return (
    <div>
      <p className="text-sm font-semibold text-teal-700">{label}</p>
      <ol className="mt-2 flex gap-2" aria-hidden>
        {steps.map((s, i) => (
          <li key={s} className="flex-1">
            <span className={`block h-1.5 rounded-full ${i <= current ? "bg-brand-600" : "bg-line"}`} />
            <span className={`mt-1 block truncate text-xs ${i === current ? "font-semibold text-ink" : "text-muted"}`}>{s}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
