"use client";

import { useTranslations } from "next-intl";
import { useActionState, type ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ActionState } from "@/server/action-state";

/**
 * A form that runs a server action and shows its message. Messages and field errors are
 * keys under "live.errors", never text from the server.
 */
export function ActionForm({ action, submit, children, className }: { action: (prev: ActionState, form: FormData) => Promise<ActionState>; submit: string; children: (state: ActionState) => ReactNode; className?: string }) {
  const t = useTranslations("live.errors");
  const [state, run, pending] = useActionState(action, {});
  return (
    <form action={run} className={className ?? "grid gap-4"} noValidate>
      {children(state)}
      {state.message && (
        <p role="alert" className="flex items-start gap-2 rounded-[var(--radius-md)] bg-danger-bg p-3 text-danger">
          <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
          {t(state.message)}
        </p>
      )}
      <Button type="submit" variant="cta" size="lg" block loading={pending}>
        {submit}
      </Button>
    </form>
  );
}
