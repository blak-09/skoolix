import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { CONTACT } from "@/config/contact";
import { LanguageSwitch } from "./language-switch";
import { Logo } from "./logo";

export async function MarketingFooter() {
  const t = await getTranslations("mkt");
  const locale = await getLocale();
  const cols = [
    {
      title: t("footer.product"),
      links: [
        { href: "/product", label: t("nav.product") },
        { href: "/for-schools", label: t("nav.schools") },
        { href: "/for-coaching", label: t("nav.coaching") },
        { href: "/pricing", label: t("nav.pricing") },
      ],
    },
    {
      title: t("footer.company"),
      links: [
        { href: "/about", label: t("nav.about") },
        { href: "/security", label: t("nav.security") },
        { href: "/contact", label: t("nav.contact") },
        { href: "/sign-in", label: t("nav.signIn") },
      ],
    },
    {
      title: t("footer.legal"),
      links: [
        { href: "/privacy", label: t("footer.privacy") },
        { href: "/terms", label: t("footer.terms") },
      ],
    },
  ];
  return (
    <footer className="bg-navy text-navy-100" data-on-dark="">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 lg:grid-cols-[1.4fr_repeat(3,1fr)_1.3fr]">
        <div className="space-y-4">
          <Logo onDark />
          <p className="max-w-xs text-base leading-relaxed">{t("footer.tagline")}</p>
          <LanguageSwitch locale={locale} label={t("nav.language")} onDark />
        </div>
        {cols.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-white">{c.title}</h2>
            <ul className="space-y-1">
              {c.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="inline-flex min-h-11 items-center text-base hover:text-white hover:underline">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <div>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-white">{t("footer.contact")}</h2>
          <p className="text-base">{t("footer.city")}</p>
          <Link href="/contact" className="mt-2 inline-flex min-h-11 items-center font-semibold text-orange hover:underline">
            {t("footer.demoLink")} →
          </Link>
          {/* Shown only once filled in (src/config/contact.ts). */}
          {CONTACT.email && (
            <p>
              <span className="sr-only">{t("footer.email")}: </span>
              <a href={`mailto:${CONTACT.email}`} className="inline-flex min-h-11 items-center text-base hover:text-white hover:underline">
                {CONTACT.email}
              </a>
            </p>
          )}
          {CONTACT.phone && (
            <p>
              <span className="sr-only">{t("footer.phone")}: </span>
              <a href={`tel:${CONTACT.phone.replace(/[^+\d]/g, "")}`} className="inline-flex min-h-11 items-center text-base hover:text-white hover:underline">
                {CONTACT.phone}
              </a>
            </p>
          )}
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-5 py-5 text-sm sm:px-8">
          <p>{t("footer.rights", { year: new Date().getFullYear() })}</p>
          <p>{t("footer.noTrackers")}</p>
        </div>
      </div>
    </footer>
  );
}
