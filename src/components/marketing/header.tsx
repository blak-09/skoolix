import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { LanguageSwitch } from "./language-switch";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";
import { MARKETING_LINKS } from "./nav-links";
import { NavLink } from "./nav-link";

export async function MarketingHeader() {
  const t = await getTranslations("mkt.nav");
  const locale = await getLocale();
  const links = MARKETING_LINKS.map((l) => ({ href: l.href, label: t(l.label) }));
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-cream/90 backdrop-blur supports-[backdrop-filter]:bg-cream/75">
      <div className="relative mx-auto flex h-16 max-w-6xl items-center gap-4 px-5 sm:px-8">
        <Link href="/" aria-label={t("home")} className="rounded-[var(--radius-md)]">
          <Logo />
        </Link>
        <nav aria-label={t("label")} className="ml-4 hidden xl:block">
          <ul className="flex items-center gap-1">
            {links.map((l) => (
              <li key={l.href}>
                <NavLink href={l.href}>{l.label}</NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <LanguageSwitch locale={locale} label={t("language")} className="hidden sm:inline-flex" />
          <Link href="/sign-in" className="hidden min-h-11 items-center whitespace-nowrap rounded-[var(--radius-md)] px-3 font-semibold text-navy hover:bg-navy-50 md:inline-flex">
            {t("signIn")}
          </Link>
          {/* Wrapped so "hidden" is not fought by the button's own inline-flex. */}
          <span className="hidden sm:block">
            <Link href="/contact" className={buttonVariants({ variant: "cta" })}>
              {t("demo")}
            </Link>
          </span>
          <MobileMenu
            links={[...links, { href: "/about", label: t("about") }, { href: "/sign-in", label: t("signIn") }]}
            labels={{ menu: t("menu"), close: t("close") }}
            extra={
              <>
                <Link href="/contact" className={buttonVariants({ variant: "cta" })}>
                  {t("demo")}
                </Link>
                <LanguageSwitch locale={locale} label={t("language")} />
              </>
            }
          />
        </div>
      </div>
    </header>
  );
}
