import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { accessibleBrand } from "@/lib/color";
import { logout, switchOrg } from "@/app/actions";
import type { Membership, Viewer } from "@/lib/viewer";
import { LanguageSwitch } from "./language-switch";
import { NavLinks, type NavItem } from "./nav-links";
import { Icon } from "./icons";

/**
 * The frame of every signed-in screen: the school's logo, name and colour on
 * top, the language switch, and the navigation for this role.
 */
export async function AppShell({
  viewer,
  org,
  nav,
  children,
}: {
  viewer: Viewer;
  org: Membership | null;
  nav: NavItem[];
  children: ReactNode;
}) {
  const t = await getTranslations("common");
  const brand = accessibleBrand(org?.primary_color ?? "#15707A");
  const roles = Array.from(new Set(viewer.memberships.map((m) => m.role)));
  const otherOrgs = org ? viewer.memberships.filter((m) => m.org_id !== org.org_id && m.role === org.role) : [];

  return (
    <div style={{ "--brand": brand } as CSSProperties} className="min-h-screen pb-20 lg:pb-0">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-paper focus:p-3">
        {t("skipToContent")}
      </a>
      <header className="sticky top-0 z-10 border-b border-line bg-paper">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2">
          <Link href="/home" className="flex min-h-11 min-w-0 items-center gap-3">
            {org?.has_logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/logo/${org.org_id}`} alt="" className="h-10 w-10 rounded-lg object-contain" />
            ) : (
              <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand font-display text-lg font-bold text-white">
                {(org?.org_name ?? "S").slice(0, 1)}
              </span>
            )}
            <span className="truncate font-display text-lg font-bold text-navy">{org?.org_name ?? "Skoolix AI"}</span>
          </Link>
          <div className="ml-auto flex items-center gap-1">
            <LanguageSwitch />
            <form action={logout}>
              <button type="submit" className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-base font-medium text-navy hover:bg-cream">
                <Icon name="logout" className="h-5 w-5" />
                <span className="hidden sm:inline">{t("logout")}</span>
                <span className="sr-only sm:hidden">{t("logout")}</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl gap-6 px-4 py-6">
        <aside className="hidden w-60 shrink-0 lg:block">
          <NavLinks items={nav} variant="side" label={t("mainMenu")} />
          {(roles.length > 1 || otherOrgs.length > 0 || viewer.isPlatformAdmin) && (
            <div className="mt-6 border-t border-line pt-4">
              <p className="px-3 text-sm font-semibold text-muted">{t("switchArea")}</p>
              <ul className="mt-1 space-y-1">
                {roles.map((r) => (
                  <li key={r}>
                    <Link href={`/${r}`} className="flex min-h-11 items-center rounded-lg px-3 text-base text-navy hover:bg-cream">
                      {t(`roles.${r}`)}
                    </Link>
                  </li>
                ))}
                {viewer.isPlatformAdmin && (
                  <li>
                    <Link href="/platform" className="flex min-h-11 items-center rounded-lg px-3 text-base text-navy hover:bg-cream">
                      {t("roles.platform")}
                    </Link>
                  </li>
                )}
              </ul>
              {otherOrgs.map((m) => (
                <form key={m.org_id} action={switchOrg}>
                  <input type="hidden" name="orgId" value={m.org_id} />
                  <input type="hidden" name="to" value={`/${m.role}`} />
                  <button className="flex min-h-11 w-full items-center rounded-lg px-3 text-left text-base text-navy hover:bg-cream">
                    {m.org_name}
                  </button>
                </form>
              ))}
            </div>
          )}
        </aside>
        <main id="main" className="min-w-0 flex-1">
          {children}
        </main>
      </div>
      <NavLinks items={nav} variant="bottom" label={t("mainMenu")} />
    </div>
  );
}

/** Opening another role's URL shows this, never data (PRD 4). */
export async function AccessDenied() {
  const t = await getTranslations("states");
  return (
    <main id="main" className="mx-auto max-w-lg px-4 py-16 text-center">
      <h1 className="text-2xl font-bold">{t("noAccessTitle")}</h1>
      <p className="mt-2 text-base text-muted">{t("noAccessBody")}</p>
      <Link href="/home" className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-navy px-4 font-semibold text-white">
        {t("goHome")}
      </Link>
    </main>
  );
}
