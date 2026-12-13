"use client";

import { useTranslations } from "next-intl";

/** The "something went wrong" state. Shows no technical details to the user. */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("states");
  return (
    <main id="main" className="mx-auto max-w-lg px-4 py-16 text-center">
      <h1 className="text-2xl font-bold">{t("errorTitle")}</h1>
      <p className="mt-2 text-base text-muted">{t("errorBody")}</p>
      <div className="mt-6 flex justify-center gap-3">
        <button onClick={reset} className="min-h-11 rounded-lg bg-navy px-4 font-semibold text-white">
          {t("tryAgain")}
        </button>
        <a href="/home" className="inline-flex min-h-11 items-center rounded-lg border border-navy px-4 font-semibold text-navy">
          {t("goHome")}
        </a>
      </div>
    </main>
  );
}
