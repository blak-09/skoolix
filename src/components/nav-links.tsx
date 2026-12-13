"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./icons";

export type NavItem = { href: string; label: string; icon: IconName };

function isActive(pathname: string, href: string, all: NavItem[]) {
  // The longest matching item wins, so /admin/students does not also light up /admin.
  const matches = all.filter((i) => pathname === i.href || pathname.startsWith(i.href + "/"));
  const best = matches.sort((a, b) => b.href.length - a.href.length)[0];
  return best?.href === href;
}

/** Left sidebar on laptops; bottom bar (first 5 items) on phones (PRD 4). */
export function NavLinks({ items, variant, label }: { items: NavItem[]; variant: "side" | "bottom"; label: string }) {
  const pathname = usePathname();
  if (variant === "side") {
    return (
      <nav aria-label={label} className="space-y-1">
        {items.map((i) => {
          const active = isActive(pathname, i.href, items);
          return (
            <Link
              key={i.href}
              href={i.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-base font-medium ${
                active ? "bg-brand text-white" : "text-navy hover:bg-cream"
              }`}
            >
              <Icon name={i.icon} className="h-5 w-5" />
              {i.label}
            </Link>
          );
        })}
      </nav>
    );
  }
  return (
    <nav aria-label={label} className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper lg:hidden">
      <ul className="mx-auto flex max-w-xl">
        {items.slice(0, 5).map((i) => {
          const active = isActive(pathname, i.href, items);
          return (
            <li key={i.href} className="flex-1">
              <Link
                href={i.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 text-xs font-semibold ${
                  active ? "text-brand" : "text-muted"
                }`}
              >
                <Icon name={i.icon} className="h-6 w-6" />
                <span className="truncate">{i.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
