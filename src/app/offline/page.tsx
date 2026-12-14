import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { WifiOff } from "lucide-react";

export const metadata: Metadata = {
  title: "Offline",
  robots: { index: false },
};
// Built once and kept by the service worker, so it shows when the phone has no internet.
export const dynamic = "force-static";

/** Shown by the service worker when a page cannot load offline. Both languages, since it is saved once. */
export default async function OfflinePage() {
  const [en, hi] = await Promise.all([
    getTranslations({ locale: "en", namespace: "pwa.offline" }),
    getTranslations({ locale: "hi", namespace: "pwa.offline" }),
  ]);
  return (
    <main
      id="main"
      className="grid min-h-dvh place-items-center bg-cream px-5 py-10"
    >
      <div className="w-full max-w-md rounded-[var(--radius-lg)] border border-line bg-surface p-6 text-center shadow-card">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-brand-50 text-brand-700">
          <WifiOff className="size-7" aria-hidden />
        </span>
        {[en, hi].map((t, i) => (
          <section
            key={i}
            lang={i === 0 ? "en" : "hi"}
            className={i === 0 ? "mt-4" : "mt-6 border-t border-line pt-6"}
          >
            {i === 0 ? (
              <h1 className="font-display text-2xl font-bold text-ink">
                {t("title")}
              </h1>
            ) : (
              <h2 className="font-display text-2xl font-bold text-ink">
                {t("title")}
              </h2>
            )}
            <p className="mt-2 text-body">{t("body")}</p>
          </section>
        ))}
        {/* A plain link: it works without JavaScript and simply tries the app again. */}
        <a
          href="/sign-in"
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-[var(--radius-md)] bg-brand-600 px-5 font-semibold text-white hover:bg-brand-700"
        >
          {en("retry")}&nbsp;·&nbsp;<span lang="hi">{hi("retry")}</span>
        </a>
      </div>
    </main>
  );
}
