import {Sidebar,BottomTabs} from "./school-nav";
import {PrivateHistory} from "./private-history";
import { roleNames, type SchoolRole } from "@/lib/account-validation";
import {asViewer} from "@/server/live";
import { activeMembership, getViewer } from "@/server/viewer";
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

  const locale = await getLocale();
  const schoolRole=role && role!=="platform"?role:null;
  const org=viewer && schoolRole?await activeMembership(viewer,schoolRole):null;
  const brand=org?.primary_color;
  let logo:string|undefined;
  if(viewer && org?.has_logo){
    const [row]=await asViewer(viewer,tx=>tx.query<{logo:Uint8Array;logo_mime:string}>(
      "select logo,logo_mime from public.organizations where id=$1",[org.org_id]));
    if(row?.logo && ["image/png","image/jpeg","image/webp"].includes(row.logo_mime))
      logo="data:"+row.logo_mime+";base64,"+Buffer.from(row.logo).toString("base64");
  }
  return (
    <>
      <PrivateHistory/>
      <div className={schoolRole?"min-h-dvh md:grid md:grid-cols-[17rem_minmax(0,1fr)] print:block":""}>
      {schoolRole && <Sidebar logo={logo} role={schoolRole} school={orgName} name={viewer?.fullName||"My profile"}/>}
      <div className="min-w-0">
      <header style={brand?{borderTop:"4px solid "+brand}:undefined} className="print:hidden z-20 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-2 gap-y-1 md:gap-x-4 px-4 py-2">
          <p className="min-w-0 flex-1 basis-0 truncate font-display text-lg font-bold text-navy">{schoolRole?<span className="md:sr-only">{orgName}</span>:orgName}</p>
          {role && <span className="rounded-full bg-teal-50 px-3 py-1 text-sm font-semibold text-teal-800">{role==="platform"?"Platform admin":roleNames[role]}</span>}
          <div aria-hidden className="order-2 w-full md:hidden"/>
          <nav aria-label={t("nav")} className="flex flex-wrap gap-1 max-md:order-3 max-md:mr-auto">
            {!account && <Link href="/live/account" className="inline-flex min-h-11 items-center px-2 font-semibold">Account</Link>}
            {links.map((l) => (
              <Link key={l.href} href={l.href} className={"inline-flex min-h-11 items-center rounded-[var(--radius-md)] px-2 font-semibold text-navy hover:bg-navy-50 "+(schoolRole && l.href.startsWith("/live/"+schoolRole)?"max-md:hidden":"")}>
                {l.label}
              </Link>
            ))}
          </nav>
          <LanguageSwitch className="max-md:order-4 max-md:[&_button]:px-2" locale={locale} label={t("language")} />
          <form action={signOut} className="max-md:order-1">
            <button type="submit" className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] px-3 font-semibold text-muted hover:bg-navy-50">
              <LogOut className="size-5" aria-hidden />
              {t("signOut")}
            </button>
          </form>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl px-4 pb-32 pt-6 sm:px-6 md:pb-12 lg:px-10 [&_:is(button,a,input,select,textarea,summary)]:scroll-mb-24 [overflow-wrap:anywhere]">
        {children}
      </main>
      </div>
      {schoolRole && <BottomTabs role={schoolRole}/>}
      </div>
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
