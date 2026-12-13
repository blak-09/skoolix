import Link from "next/link";
import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { LanguageSwitch } from "./language-switch";

/** Frame for screens before sign-in: landing, login, join, privacy notice. */
export async function PublicShell({ children, narrow = true }: { children: ReactNode; narrow?: boolean }) {
  const t = await getTranslations("common");
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2">
          <Link href="/" className="flex min-h-11 items-center gap-2 font-display text-xl font-bold text-navy">
            <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal text-white">
              S
            </span>
            Skoolix AI
          </Link>
          <LanguageSwitch />
        </div>
      </header>
      <main id="main" className={`mx-auto px-4 py-8 ${narrow ? "max-w-md" : "max-w-5xl"}`}>
        {children}
      </main>
      <footer className="mx-auto max-w-5xl px-4 pb-8 text-sm text-muted">
        <Link href="/privacy" className="underline underline-offset-4">
          {t("privacyNotice")}
        </Link>
      </footer>
    </div>
  );
}
