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
    <div className="2xl:hidden">
      <button
        ref={btn}
        type="button"
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen((o) => !o)}
        className="grid size-11 place-items-center rounded-full text-s-text hover:bg-s-glass"
        aria-label={open ? labels.close : labels.menu}
      >
        <svg viewBox="0 0 24 24" className="size-6" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>
      <div id="mobile-menu" hidden={!open} className="absolute inset-x-0 top-full mt-2 max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-[1.75rem] border border-s-border bg-s-bg-2 shadow-[0_24px_60px_-20px_rgb(0_0_0/0.6)] backdrop-blur-[24px]">
        <nav className="px-4 py-4">
          <ul className="space-y-1">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} onClick={()=>setOpen(false)} aria-current={pathname === l.href ? "page" : undefined} className={cn("flex min-h-12 items-center rounded-[var(--radius-md)] px-3 text-lg font-semibold", pathname === l.href ? "bg-s-glass text-s-accent" : "text-s-text hover:bg-s-glass")}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-s-border pt-4">{extra}</div>
        </nav>
      </div>
    </div>
  );
}
