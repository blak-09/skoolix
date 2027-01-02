"use client";

import { useEffect, useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";
import { SITE_THEME_KEY } from "./site-theme-script";

type Theme = "dark" | "light";
const EVENT = "skoolix-site-theme";

function read(): Theme {
  return document.documentElement.dataset.siteTheme === "light" ? "light" : "dark";
}
function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}

/** Sun / moon button. Its label says what pressing it will do. */
export function ThemeToggle({ labels, className }: { labels: { toLight: string; toDark: string }; className?: string }) {
  // If the page was ever redrawn from scratch, put the saved choice back.
  useEffect(() => {
    try {
      if (localStorage.getItem(SITE_THEME_KEY) !== "dark" && read() !== "light") {
        document.documentElement.setAttribute("data-site-theme", "light");
        window.dispatchEvent(new Event(EVENT));
      }
    } catch {
      // Storage blocked: keep the default.
    }
  }, []);
  const theme = useSyncExternalStore(subscribe, read, () => "dark" as Theme);
  const next: Theme = theme === "dark" ? "light" : "dark";
  const label = next === "light" ? labels.toLight : labels.toDark;
  return (
    <button
      type="button"
      onClick={() => {
        const root = document.documentElement;
        root.setAttribute("data-switching-palette", "");
        if (next === "light") document.documentElement.setAttribute("data-site-theme", "light");
        else document.documentElement.removeAttribute("data-site-theme");
        // Commit the new colors before restoring hover transitions.
        void root.offsetWidth;
        root.removeAttribute("data-switching-palette");
        try {
          localStorage.setItem(SITE_THEME_KEY, next);
        } catch {
          // Private mode: the choice lasts for this visit only.
        }
        window.dispatchEvent(new Event(EVENT));
      }}
      aria-label={label}
      title={label}
      className={cn("grid size-11 shrink-0 place-items-center rounded-full text-s-text transition-colors hover:bg-s-glass", className)}
    >
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {theme === "dark" ? (
          // Sun: "go light"
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </>
        ) : (
          // Moon: "go dark"
          <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />
        )}
      </svg>
    </button>
  );
}
