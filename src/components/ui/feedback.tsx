"use client";

import { onlineManager } from "@tanstack/react-query";
import { AlertOctagon, Inbox, RefreshCw, WifiOff } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";
import { Button } from "./button";

/** A grey shimmering placeholder while data loads. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-shimmer rounded-[var(--radius-sm)] bg-[linear-gradient(90deg,var(--color-navy-50)_25%,var(--color-navy-100)_37%,var(--color-navy-50)_63%)] bg-[length:400%_100%]", className)} />;
}

/** Loading placeholder shaped like a checked copy: title, notebook page and the marks beside it. */
export function CopySkeleton() {
  const t = useTranslations("states");
  return (
    <div role="status" className="space-y-5">
      <span className="sr-only">{t("loading")}</span>
      <div className="space-y-2">
        <Skeleton className="h-8 w-2/3 max-w-md" />
        <Skeleton className="h-4 w-1/2 max-w-xs" />
      </div>
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="aspect-[3/4] rounded-[var(--radius-lg)] border border-line bg-[repeating-linear-gradient(#FDFBF4_0,#FDFBF4_31px,#DCE5F1_32px)] p-6">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className={cn("mb-8 h-4", i % 2 ? "w-1/3" : "w-1/2")} />
          ))}
        </div>
        <div className="space-y-3 rounded-[var(--radius-lg)] border border-line bg-surface p-5">
          <Skeleton className="h-4 w-1/4" />
          <Skeleton className="h-10 w-1/3" />
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] bg-paper p-3">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-6 w-12" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** A whole-card loading placeholder, announced once to screen readers. */
export function LoadingCard({ lines = 3, className }: { lines?: number; className?: string }) {
  const t = useTranslations("states");
  return (
    <div role="status" className={cn("space-y-3 rounded-[var(--radius-lg)] border border-line bg-surface p-5", className)}>
      <span className="sr-only">{t("loading")}</span>
      <Skeleton className="h-5 w-1/3" />
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={cn("h-4", i % 2 ? "w-4/5" : "w-full")} />
      ))}
    </div>
  );
}

/** Nothing here yet: say so kindly and offer the next step. */
export function EmptyState({ title, body, action, icon, className }: { title: string; body?: ReactNode; action?: ReactNode; icon?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center rounded-[var(--radius-lg)] border border-dashed border-line-strong bg-paper px-6 py-10 text-center", className)}>
      <span className="mb-3 grid size-12 place-items-center rounded-full bg-brand-50 text-brand-700 [&_svg]:size-6">{icon ?? <Inbox aria-hidden />}</span>
      <h3 className="text-lg font-semibold">{title}</h3>
      {body && <p className="mt-1 max-w-md text-muted">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Something failed: plain words and a retry. */
export function ErrorState({ onRetry, title, body, className }: { onRetry?: () => void; title?: string; body?: string; className?: string }) {
  const t = useTranslations("states");
  return (
    <div role="alert" className={cn("flex flex-col items-center rounded-[var(--radius-lg)] border border-danger-border bg-danger-bg px-6 py-10 text-center", className)}>
      <AlertOctagon className="mb-3 size-8 text-danger" aria-hidden />
      <h3 className="text-lg font-semibold">{title ?? t("errorTitle")}</h3>
      <p className="mt-1 max-w-md text-ink">{body ?? t("errorBody")}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-4" onClick={onRetry} icon={<RefreshCw aria-hidden />}>
          {t("tryAgain")}
        </Button>
      )}
    </div>
  );
}

function useOnline() {
  return useSyncExternalStore(
    (cb) => onlineManager.subscribe(cb),
    () => onlineManager.isOnline(),
    () => true,
  );
}

/** Shown at the top when the phone has no internet. Says what still works. */
export function OfflineBanner() {
  const t = useTranslations("states");
  const online = useOnline();
  if (online) return null;
  return (
    <div role="status" className="sticky top-0 z-50 flex items-center justify-center gap-2 bg-navy px-4 py-2 text-center text-sm font-medium text-white">
      <WifiOff className="size-4 shrink-0" aria-hidden />
      {t("offline")}
    </div>
  );
}

/** Success: a big tick and a message. */
export function SuccessState({ title, body, action, className }: { title: string; body?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div role="status" className={cn("flex flex-col items-center px-6 py-10 text-center", className)}>
      <svg viewBox="0 0 52 52" className="mb-4 size-16" aria-hidden>
        <circle cx="26" cy="26" r="24" className="fill-success-bg stroke-success" strokeWidth="2.5" />
        <path d="M15 27 l7 7 l15 -16" fill="none" className="stroke-success [stroke-dasharray:40] [stroke-dashoffset:40] motion-safe:animate-[draw_0.5s_0.15s_ease-out_forwards] motion-reduce:[stroke-dashoffset:0]" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <h3 className="text-xl font-semibold">{title}</h3>
      {body && <p className="mt-1 max-w-md text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
