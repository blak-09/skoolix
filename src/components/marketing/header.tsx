import { cookies } from "next/headers";
import { signOut } from "@/app/(live)/login/actions";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { LanguageSwitch } from "./language-switch";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";
import { MARKETING_LINKS } from "./nav-links";
import { NavLink } from "./nav-link";
import { ThemeToggle } from "./site-theme";
import { pillClass } from "./stage";

/**
 * A floating glass pill, fixed near the top with a gap around it.
 * It takes no height itself, so the page shows through underneath.
 */
export async function MarketingHeader() {
  const t = await getTranslations("mkt.nav");
  const hasSession = (await cookies()).has("skx_session");
  const locale = await getLocale();
  const links = MARKETING_LINKS.filter(l=>l.href!=="/security").map((l) => ({ href: String(l.href), label: t(l.label) }));
  links.splice(1,0,{href:"/#how-title",label:"How it works"});
  links.splice(3,0,{href:"/#teachers-title",label:"For teachers"});
  links.splice(5,0,{href:"/#parents-title",label:"For parents"});
  links.push({href:"/about",label:t("about")});
  const themeLabels = { toLight: t("themeToLight"), toDark: t("themeToDark") };
  return (
    <header className="pointer-events-none sticky top-0 z-40 h-0">
      <div className="px-3 pt-3 sm:px-5 sm:pt-4">
        <div className="pointer-events-auto relative mx-auto flex h-16 max-w-[1440px] items-center gap-2 rounded-full border border-s-border bg-s-glass-strong pl-4 pr-2 shadow-sm backdrop-blur-[24px] sm:pl-5">
          <Link href="/" aria-label={t("home")} className="shrink-0 rounded-full">
            <Logo site />
          </Link>
          <nav aria-label={t("label")} className="ml-2 hidden xl:block">
            <ul className="flex items-center">
              {links.map((l) => (
                <li key={l.href}>
                  <NavLink href={l.href}>{l.label}</NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="ml-auto flex items-center gap-1 sm:gap-1.5">
            <LanguageSwitch locale={locale} label={t("language")} site className="hidden 2xl:inline-flex" />
            {hasSession ? <form action={signOut}>
              <button className="min-h-11 px-2 font-semibold text-s-text">Sign out</button>
            </form> : <Link href="/sign-in" className="inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-1 text-sm font-semibold text-s-text hover:bg-s-glass">
              {t("signIn")}
            </Link>}
            <ThemeToggle labels={themeLabels} />
            <span className="hidden sm:block">
              <Link href="/request-demo" className={pillClass("primary", "sm")}>
                {t("demo")}
              </Link>
            </span>
            <MobileMenu
              links={[...links, { href: "/security", label: t("security") }, { href: "/contact", label: t("contact") }, { href: "/register-school", label: "Register a school" }, hasSession ? {href:"/live",label:"Dashboard"} : { href: "/sign-in", label: t("signIn") }]}
              labels={{ menu: t("menu"), close: t("close") }}
              extra={
                <>
                  <Link href="/request-demo" className={pillClass("primary")}>
                    {t("demo")}
                  </Link>
                  <LanguageSwitch locale={locale} label={t("language")} site />
                </>
              }
            />
          </div>
        </div>
      </div>
    </header>
  );
}
