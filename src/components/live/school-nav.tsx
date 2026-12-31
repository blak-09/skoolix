"use client";

import {Menu, School} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {useState} from "react";
import {useTranslations} from "next-intl";
import {BottomSheet} from "@/components/ui/dialog";
import {NAV} from "@/components/layout/nav";
import {schoolRoutes} from "@/lib/school-routes";
import type {SchoolRole} from "@/lib/account-validation";
import {cn} from "@/lib/cn";

function useMenu(role:SchoolRole) {
  const pathname=usePathname();
  const params=useSearchParams();
  const items=NAV[role].map(item=>({...item,href:schoolRoutes[item.href]}));
  const activeRoute=(href:string)=>{
    const [path,search]=href.split("#")[0].split("?");
    if(pathname.startsWith("/live/teacher/homework/")) return href===schoolRoutes["/teacher/homework"];
    if(pathname.startsWith("/live/teacher/tests/")) return href===schoolRoutes["/teacher/tests"];
    return path===pathname && new URLSearchParams(search).get("view")===params.get("view");
  };
  return {items,activeRoute};
}

export function Sidebar({role,school,name,logo}:{role:SchoolRole;school:string;name:string;logo?:string}) {
  const t=useTranslations("nav");
  const tc=useTranslations("ui");
  const {items,activeRoute}=useMenu(role);
  return (
    <aside className="sticky top-0 hidden print:!hidden h-dvh flex-col border-r border-line bg-paper md:flex">
      <div className="px-5 py-5">
        <Link href={"/live/"+role} className="flex items-center gap-3 font-display text-lg font-bold text-navy">{logo?<Image src={logo} alt="" unoptimized width={40} height={40} className="size-10 rounded-lg object-contain"/>:<School aria-hidden className="size-9 shrink-0 rounded-xl bg-navy p-2 text-white"/>}<span className="line-clamp-2 break-words">{school}</span></Link>
      </div>
      <nav aria-label={tc("mainMenu")} className="flex-1 overflow-y-auto px-3">
        <ul className="space-y-0.5">
          {items.map((item) => {
            const active = activeRoute(item.href);
            return (
              <li key={item.href}>
                <Link
                  prefetch={false} href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-[var(--radius-md)] px-3 font-medium transition-colors",
                    active ? "bg-brand-600 text-white shadow-soft" : "text-ink hover:bg-brand-50 hover:text-navy",
                  )}
                >
                  <item.icon className="size-5 shrink-0" aria-hidden />
                  {t(item.label)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="border-t border-line px-5 py-4 text-sm">
        <Link href="/live/account" className="block truncate font-bold text-navy hover:underline">{name}</Link>
        <p className="text-muted">{tc("roles."+role)}</p>
      </div>
    </aside>
  );
}

export function BottomTabs({role}:{role:SchoolRole}) {
  const t = useTranslations("nav");
  const tc = useTranslations("ui");
  const [more, setMore] = useState(false);
  const {items,activeRoute} = useMenu(role);
  const tabs = items.filter((i) => i.tab);
  const rest = items.filter((i) => !i.tab);
  const restActive = rest.some((i) => activeRoute(i.href));
  return (
    <nav aria-label={tc("mainMenu")} className="print:hidden fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <ul className="grid grid-cols-5 [overflow-wrap:anywhere]">
        {tabs.map((item) => {
          const active = activeRoute(item.href);
          return (
            <li key={item.href}>
              <Link prefetch={false} href={item.href} aria-current={active ? "page" : undefined} className={cn("flex min-h-16 flex-col items-center justify-center gap-0.5 px-1 text-xs font-semibold", active ? "text-brand-700" : "text-muted")}>
                <span className={cn("grid h-8 w-14 place-items-center rounded-full transition-colors", active && "bg-brand-100")}>
                  <item.icon className="size-5" aria-hidden />
                </span>
                <span className="max-w-full text-center text-[11px] leading-tight tracking-tight">{t(item.label)}</span>
              </Link>
            </li>
          );
        })}
        <li>
          <BottomSheet
            open={more}
            onOpenChange={setMore}
            title={tc("more")}
            trigger={
              <button type="button" className={cn("flex min-h-16 w-full flex-col items-center justify-center gap-0.5 text-xs font-semibold", restActive ? "text-brand-700" : "text-muted")} aria-current={restActive ? "page" : undefined}>
                <span className={cn("grid h-8 w-14 place-items-center rounded-full", restActive && "bg-brand-100")}>
                  <Menu className="size-5" aria-hidden />
                </span>
                {tc("more")}
              </button>
            }
          >
            <ul className="grid grid-cols-3 gap-2">
              {rest.map((item) => (
                <li key={item.href}>
                  <Link prefetch={false} href={item.href} onClick={() => setMore(false)} className="flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-line bg-paper p-2 text-center text-sm font-semibold text-navy hover:bg-brand-50">
                    <item.icon className="size-6 text-brand-700" aria-hidden />
                    {t(item.label)}
                  </Link>
                </li>
              ))}
            </ul>
          </BottomSheet>
        </li>
      </ul>
    </nav>
  );
}
