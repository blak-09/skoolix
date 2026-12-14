"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Dialog as D } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface DialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
}

/** A centred dialog on laptop. Focus stays inside; Esc closes it. */
export function Modal({ open, onOpenChange, trigger, title, description, children, footer, className }: DialogProps) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <D.Trigger asChild>{trigger}</D.Trigger>}
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-navy/40 backdrop-blur-[2px] data-[state=open]:animate-[fade-up_0.2s]" />
        <D.Content className={cn("fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[var(--radius-xl)] bg-surface p-6 shadow-raised focus:outline-none", className)}>
          <Header title={title} description={description} />
          {children && <div className="mt-4">{children}</div>}
          {footer && <div className="mt-6 flex flex-wrap justify-end gap-2">{footer}</div>}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

/** Slides up from the bottom on a phone (and is a dialog on laptop). Easy to reach with a thumb. */
export function BottomSheet({ open, onOpenChange, trigger, title, description, children, footer, className }: DialogProps) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <D.Trigger asChild>{trigger}</D.Trigger>}
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-navy/40" />
        <D.Content
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 max-h-[88dvh] overflow-y-auto rounded-t-[var(--radius-xl)] bg-surface px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 shadow-raised focus:outline-none motion-safe:animate-[sheet-up_0.25s_cubic-bezier(0.2,0.7,0.2,1)] md:inset-x-auto md:bottom-auto md:left-1/2 md:top-1/2 md:w-full md:max-w-lg md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[var(--radius-xl)] md:p-6",
            className,
          )}
        >
          <div aria-hidden className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line-strong md:hidden" />
          <Header title={title} description={description} />
          {children && <div className="mt-4">{children}</div>}
          {footer && <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{footer}</div>}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

function Header({ title, description }: { title: ReactNode; description?: ReactNode }) {
  const t = useTranslations("ui");
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <D.Title className="font-display text-xl font-semibold text-navy">{title}</D.Title>
        {description ? <D.Description className="mt-1 text-muted">{description}</D.Description> : <D.Description className="sr-only">{title}</D.Description>}
      </div>
      <D.Close className="-mr-2 -mt-1 grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-navy-50 hover:text-navy" aria-label={t("close")}>
        <X className="size-5" aria-hidden />
      </D.Close>
    </div>
  );
}

export const DialogClose = D.Close;
