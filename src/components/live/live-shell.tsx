import {PrivateHistory} from "./private-history";
import { roleNames, type SchoolRole } from "@/lib/account-validation";
import { getViewer } from "@/server/viewer";
import { LogOut } from "lucide-react";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { LanguageSwitch } from "@/components/marketing/language-switch";
import type { ReactNode } from "react";
import { signOut } from "@/app/(live)/login/actions";

/** Header for the real screens: school name, a few links, sign out. Phone first. */
export async function LiveShell({ orgName, links, children, role, account=false }: { role?:SchoolRole|"platform"; account?:boolean; orgName: string; links: { href: string; label: string }[]; children: ReactNode }) {
  const t = await getTranslations("live");
  const viewer = await getViewer();
  const brand = viewer?.memberships.find(m=>m.org_name===orgName)?.primary_color;
  const locale = await getLocale();
  return (
    <>
      <PrivateHistory/>
      <header style={brand?{borderTop:"4px solid "+brand}:undefined} className="md:sticky md:top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-2 gap-y-1 md:gap-x-4 px-4 py-2">
          <p className="min-w-0 flex-1 basis-0 truncate font-display text-lg font-bold text-navy">{orgName}</p>
          {role && <span className="rounded-full bg-teal-50 px-3 py-1 text-sm font-semibold text-teal-800">{role==="platform"?"Platform admin":roleNames[role]}</span>}
          <div aria-hidden className="order-2 w-full md:hidden"/>
          <nav aria-label={t("nav")} className="flex flex-wrap gap-1 max-md:order-3 max-md:mr-auto">
            {!account && <Link href="/live/account" className="inline-flex min-h-11 items-center px-2 font-semibold">Account</Link>}
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="inline-flex min-h-11 items-center rounded-[var(--radius-md)] px-2 font-semibold text-navy hover:bg-navy-50">
                {l.label}
              </Link>
            ))}
          </nav>
          <LanguageSwitch className="max-md:order-4" locale={locale} label={t("language")} />
          <form action={signOut} className="max-md:order-1">
            <button type="submit" className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] px-3 font-semibold text-muted hover:bg-navy-50">
              <LogOut className="size-5" aria-hidden />
              {t("signOut")}
            </button>
          </form>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-5xl px-4 pb-16 pt-6 [overflow-wrap:anywhere]">
        {children}
      </main>
    </>
  );
}

export async function NoAccess() {
  const t = await getTranslations("live");
  return (
    <main id="main" className="mx-auto max-w-md px-5 py-16 text-center">
      <h1 className="font-display text-2xl font-bold text-navy">{t("noAccessTitle")}</h1>
      <p className="mt-2 text-lg text-body">{t("noAccessBody")}</p>
      <Link href="/live" className="mt-6 inline-block font-semibold text-teal-700 underline">View my access</Link>
      <form action={signOut} className="mt-6">
        <button type="submit" className="min-h-11 font-semibold text-brand-700 underline underline-offset-4">{t("signOut")}</button>
      </form>
    </main>
  );
}

/** DD/MM/YYYY in India time. */
export function formatDate(iso: string, withTime = false) {
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00+05:30` : iso);
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", day: "2-digit", month: "2-digit", year: "numeric", ...(withTime ? { hour: "2-digit", minute: "2-digit", hour12: true } : {}) }).format(d);
  return p.replace(",", "");
}
