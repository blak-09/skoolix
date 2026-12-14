"use client";

import { Bell, Menu } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { BottomSheet } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/feedback";
import { useMe, useNotifications, useOrg } from "@/lib/api/hooks";
import type { Role } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { useDemo } from "@/lib/demo/settings";
import { isActive, NAV, roleFromPath } from "./nav";
import { OrgLogo } from "@/components/admin/org-logo";

/**
 * The frame around every app screen. Laptop: a left sidebar. Phone: a top bar
 * and a bottom tab bar with big targets. The school's logo and colour theme it.
 */
const noop = () => () => {};

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const routeRole = roleFromPath(pathname) ?? "parent";
  const { role, set } = useDemo();

  // The URL decides the role; keep the demo session in step with it.
  useEffect(() => {
    if (role !== routeRole) set({ role: routeRole });
  }, [role, routeRole, set]);

  // During hydration React shows the server's default settings, while the data layer
  // already reads the saved ones. Wait for the client view, so no screen fetches data
  // as the wrong role (it would be refused and show an error).
  const onClient = useSyncExternalStore(noop, () => true, () => false);
  const ready = onClient && role === routeRole;
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[17rem_1fr]">
      <Sidebar role={routeRole} pathname={pathname} />
      <div className="flex min-w-0 flex-col">
        <TopBar role={routeRole} />
        {/* At least a full screen tall, so the footer starts below the fold and does not jump as data arrives. */}
        <main id="main" tabIndex={-1} className="mx-auto min-h-dvh w-full max-w-6xl flex-1 px-4 pb-28 pt-5 focus:outline-none sm:px-6 md:pb-12 md:pt-8 lg:px-10">
          {ready ? children : null}
        </main>
        <SampleFooter />
      </div>
      <BottomTabs role={routeRole} pathname={pathname} />
    </div>
  );
}

export function OrgBrand({ compact }: { compact?: boolean }) {
  const { data: org } = useOrg();
  if (!org) return <Skeleton className="h-10 w-40" />;
  return (
    <Link href="/" className="flex min-h-11 min-w-0 items-center gap-3 rounded-[var(--radius-md)]">
      <OrgLogo org={org} />
      <span className={cn("min-w-0", compact && "max-md:max-w-[11rem]")}>
        <span className="block truncate font-display font-bold leading-tight text-navy">{org.name}</span>
        <span className="block truncate text-xs text-muted">{org.city}</span>
      </span>
    </Link>
  );
}

function Sidebar({ role, pathname }: { role: Role; pathname: string }) {
  const t = useTranslations("nav");
  const tc = useTranslations("ui");
  const { data: me } = useMe();
  return (
    <aside className="sticky top-0 hidden print:!hidden h-dvh flex-col border-r border-line bg-paper md:flex">
      <div className="px-5 py-5">
        <OrgBrand />
      </div>
      <nav aria-label={tc("mainMenu")} className="flex-1 overflow-y-auto px-3">
        <ul className="space-y-0.5">
          {NAV[role].map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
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
        {me ? (
          <>
            <p className="font-semibold text-navy">{me.name}</p>
            <p className="text-muted">{tc(`roles.${role}`)}</p>
          </>
        ) : (
          <Skeleton className="h-9 w-32" />
        )}
      </div>
    </aside>
  );
}

function TopBar({ role }: { role: Role }) {
  const t = useTranslations("ui");
  const { data: notes } = useNotifications();
  const unread = notes?.filter((n) => !n.read).length ?? 0;
  const alertsHref = role === "parent" ? "/parent/alerts" : role === "teacher" ? "/teacher" : "/admin";
  return (
    <header className="sticky top-0 z-30 flex print:hidden min-h-16 items-center justify-between gap-3 border-b border-line bg-paper/90 px-4 backdrop-blur sm:px-6 md:static md:bg-transparent md:backdrop-blur-none lg:px-10">
      <div className="md:hidden">
        <OrgBrand compact />
      </div>
      <p className="hidden text-sm text-muted md:block">{t(`roles.${role}`)}</p>
      <Link href={alertsHref} className="relative grid size-11 place-items-center rounded-full text-navy hover:bg-navy-50" aria-label={unread ? t("alertsUnread", { n: unread > 9 ? "9+" : unread }) : t("alerts")}>
        <Bell className="size-5" aria-hidden />
        {unread > 0 && (
          <span aria-hidden className="absolute right-1.5 top-1.5 grid min-w-5 place-items-center rounded-full bg-orange px-1 text-xs font-bold text-navy">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </Link>
    </header>
  );
}

function BottomTabs({ role, pathname }: { role: Role; pathname: string }) {
  const t = useTranslations("nav");
  const tc = useTranslations("ui");
  const [more, setMore] = useState(false);
  const tabs = NAV[role].filter((i) => i.tab);
  const rest = NAV[role].filter((i) => !i.tab);
  const restActive = rest.some((i) => isActive(pathname, i.href));
  return (
    <nav aria-label={tc("mainMenu")} className="print:hidden fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <ul className="grid grid-cols-5">
        {tabs.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <li key={item.href}>
              <Link href={item.href} aria-current={active ? "page" : undefined} className={cn("flex min-h-16 flex-col items-center justify-center gap-0.5 px-1 text-xs font-semibold", active ? "text-brand-700" : "text-muted")}>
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
                  <Link href={item.href} onClick={() => setMore(false)} className="flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-line bg-paper p-2 text-center text-sm font-semibold text-navy hover:bg-brand-50">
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

function SampleFooter() {
  const t = useTranslations("ui");
  return <p className="px-4 pb-24 text-center text-xs text-muted md:pb-6">{t("sampleFooter")}</p>;
}

export function PageHeader({ title, intro, action, back }: { title: ReactNode; intro?: ReactNode; action?: ReactNode; back?: ReactNode }) {
  return (
    <div className="mb-6 animate-fade-up">
      {back}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
          {intro && <p className="mt-1 max-w-2xl text-body">{intro}</p>}
        </div>
        {action && <div className="min-w-0 max-w-full">{action}</div>}
      </div>
    </div>
  );
}
