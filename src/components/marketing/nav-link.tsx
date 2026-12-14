"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** A header link that marks the current page. */
export function NavLink({ href, children }: { href: string; children: ReactNode }) {
  const active = usePathname() === href;
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={cn("inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-3 text-base font-semibold transition-colors", active ? "text-s-accent underline decoration-2 underline-offset-8" : "text-s-muted hover:bg-s-glass hover:text-s-text")}>
      {children}
    </Link>
  );
}
