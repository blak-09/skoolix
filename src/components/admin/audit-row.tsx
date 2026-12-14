"use client";

import { useTranslations } from "next-intl";
import { Badge, type Tone } from "@/components/ui/badge";
import type { AuditEntry, Role } from "@/lib/api";
import { formatDate, formatTime } from "@/lib/format";

const ROLE_TONE: Record<Role, Tone> = {
  admin: "brand",
  teacher: "info",
  parent: "neutral",
};

/** One line of the audit log: who, what, on what, when. Actions are codes, shown in the reader's language. */
export function AuditRow({ a, compact }: { a: AuditEntry; compact?: boolean }) {
  const t = useTranslations("admin.audit");
  const tr = useTranslations("ui.roles");
  const key = `actions.${a.action.replace(/\./g, "_")}`;
  const action = t.has(key) ? t(key) : a.action;
  return (
    <li className="flex flex-wrap items-start gap-x-3 gap-y-1 px-5 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-ink">
          <span className="font-semibold">{a.actorName}</span>{" "}
          <span className="text-body">· {action}</span>
        </p>
        {a.target && (
          <p className="break-words text-sm text-muted">{a.target}</p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {!compact && (
          <Badge tone={ROLE_TONE[a.actorRole]}>{tr(a.actorRole)}</Badge>
        )}
        <time dateTime={a.at} className="text-sm tabular-nums text-muted">
          {formatDate(a.at)} {formatTime(a.at)}
        </time>
      </div>
    </li>
  );
}
