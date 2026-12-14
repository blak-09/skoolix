"use client";

import { Download, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button, IconButton } from "@/components/ui/button";

/** The browser's install prompt (Chrome and Edge on Android and desktop). Not in TypeScript's DOM types yet. */
type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISSED_KEY = "skoolix-install-dismissed";

/**
 * Registers the service worker (production only, so development always shows fresh code)
 * and offers "Install the app" once, on phones that support it. Saying "Not now" hides it for 30 days.
 */
export function Pwa() {
  const t = useTranslations("pwa");
  const [event, setEvent] = useState<InstallEvent | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then(() => navigator.serviceWorker.ready)
        .then((reg) => {
          // Files this page loaded before the worker started: keep them for offline use.
          const urls = performance
            .getEntriesByType("resource")
            .map((e) => e.name);
          reg.active?.postMessage({
            type: "warm",
            urls,
            page: location.pathname,
          });
        })
        .catch(() => undefined);
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      const until = Number(localStorage.getItem(DISMISSED_KEY) ?? 0);
      if (Date.now() > until) setEvent(e as InstallEvent);
    };
    const onInstalled = () => setEvent(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!event) return null;
  const notNow = () => {
    localStorage.setItem(
      DISMISSED_KEY,
      String(Date.now() + 30 * 24 * 3600 * 1000),
    );
    setEvent(null);
  };
  return (
    <aside
      aria-label={t("install.title")}
      className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center gap-3 rounded-[var(--radius-lg)] border border-line bg-surface p-3 shadow-raised lg:bottom-6"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- our own small icon */}
      <img
        src="/icons/icon-192.png"
        alt=""
        className="size-11 shrink-0 rounded-[var(--radius-md)]"
      />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-ink">{t("install.title")}</p>
        <p className="text-sm text-body">{t("install.body")}</p>
      </div>
      <Button
        size="compact"
        icon={<Download aria-hidden />}
        onClick={async () => {
          await event.prompt();
          await event.userChoice.catch(() => undefined);
          setEvent(null);
        }}
      >
        {t("install.action")}
      </Button>
      <IconButton label={t("install.notNow")} onClick={notNow}>
        <X aria-hidden />
      </IconButton>
    </aside>
  );
}
