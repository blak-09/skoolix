"use client";

import { CheckCircle2, Info, TriangleAlert, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { create } from "zustand";
import { cn } from "@/lib/cn";

type ToastTone = "success" | "info" | "warning";
interface ToastItem {
  id: number;
  tone: ToastTone;
  title: string;
  body?: string;
}

const useToasts = create<{ items: ToastItem[]; remove: (id: number) => void }>((set) => ({
  items: [],
  remove: (id) => set((s) => ({ items: s.items.filter((t) => t.id !== id) })),
}));

let nextId = 1;
/** Show a short message at the bottom. It goes away by itself after 5 seconds. */
export function toast(title: string, opts: { tone?: ToastTone; body?: string } = {}) {
  const id = nextId++;
  useToasts.setState((s) => ({ items: [...s.items.slice(-2), { id, tone: opts.tone ?? "success", title, body: opts.body }] }));
  setTimeout(() => useToasts.getState().remove(id), 5000);
}

const ICONS = { success: CheckCircle2, info: Info, warning: TriangleAlert };

export function Toaster() {
  const { items, remove } = useToasts();
  const t = useTranslations("ui");
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6">
      {items.map((it) => {
        const Icon = ICONS[it.tone];
        return (
          <div key={it.id} className="pointer-events-auto flex w-full max-w-sm animate-fade-up items-start gap-3 rounded-[var(--radius-md)] bg-navy px-4 py-3 text-white shadow-raised" data-on-dark>
            <Icon className={cn("mt-0.5 size-5 shrink-0", it.tone === "success" ? "text-teal-200" : it.tone === "warning" ? "text-orange" : "text-navy-200")} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{it.title}</p>
              {it.body && <p className="text-sm text-navy-100">{it.body}</p>}
            </div>
            <button type="button" onClick={() => remove(it.id)} className="-m-2 grid size-11 place-items-center rounded-full hover:bg-white/10" aria-label={t("dismiss")}>
              <X className="size-4" aria-hidden />
            </button>
          </div>
        );
      })}
    </div>
  );
}
