"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLocale } from "@/app/actions";
import { cn } from "@/lib/cn";

/** English / हिन्दी. Saves the choice in a cookie and re-renders the page on the server. */
export function LanguageSwitch({ locale, label, className, onDark, site }: { locale: string; label: string; className?: string; onDark?: boolean; site?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const choose = (l: string) =>
    start(async () => {
      await setLocale(l);
      router.refresh();
    });
  return (
    <div role="group" aria-label={label} aria-busy={pending} className={cn("inline-flex rounded-full border p-0.5", site ? "border-s-border-strong bg-s-glass" : onDark ? "border-white/25" : "border-line-strong bg-surface", className)}>
      {[
        { v: "en", t: "English" },
        { v: "hi", t: "हिन्दी" },
      ].map((o) => (
        <button
          key={o.v}
          type="button"
          lang={o.v}
          aria-pressed={locale === o.v}
          onClick={() => locale !== o.v && choose(o.v)}
          className={cn(
            "min-h-11 min-w-11 rounded-full px-3 text-base font-semibold transition-colors",
            site
              ? locale === o.v
                ? "bg-s-text text-s-bg"
                : "text-s-muted hover:text-s-text"
              : locale === o.v
                ? onDark
                  ? "bg-white text-navy"
                  : "bg-navy text-white"
                : onDark
                  ? "text-white hover:bg-white/10"
                  : "text-ink hover:bg-navy-50",
          )}
        >
          {o.t}
        </button>
      ))}
    </div>
  );
}
