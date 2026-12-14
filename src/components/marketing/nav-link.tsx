"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** A header link that marks the current page. */
export function NavLink({ href, children }: { href: string; children: ReactNode }) {
  const active = usePathname() === href;
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={cn("inline-flex min-h-11 items-center whitespace-nowrap rounded-[var(--radius-md)] px-3 text-[15px] font-semibold transition-colors", active ? "text-teal-800 underline decoration-2 underline-offset-8" : "text-ink hover:bg-navy-50 hover:text-navy")}>
      {children}
    </Link>
  );
}
