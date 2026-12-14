"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

/** The phone menu: a button that opens the page links below the header. Esc or a link closes it. */
export function MobileMenu({ links, labels, extra }: { links: { href: string; label: string }[]; labels: { menu: string; close: string }; extra: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const btn = useRef<HTMLButtonElement>(null);
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btn.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <div className="xl:hidden">
      <button
        ref={btn}
        type="button"
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen((o) => !o)}
        className="grid size-11 place-items-center rounded-[var(--radius-md)] text-navy hover:bg-navy-50"
        aria-label={open ? labels.close : labels.menu}
      >
        <svg viewBox="0 0 24 24" className="size-6" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>
      <div id="mobile-menu" hidden={!open} className="absolute inset-x-0 top-full border-b border-line bg-paper shadow-raised">
        <nav className="mx-auto max-w-6xl px-5 py-4">
          <ul className="space-y-1">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} aria-current={pathname === l.href ? "page" : undefined} className={cn("flex min-h-12 items-center rounded-[var(--radius-md)] px-3 text-lg font-semibold", pathname === l.href ? "bg-teal-50 text-teal-800" : "text-navy hover:bg-navy-50")}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4">{extra}</div>
        </nav>
      </div>
    </div>
  );
}
