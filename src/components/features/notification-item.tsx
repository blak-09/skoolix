"use client";

import {
  AlarmClock,
  Bell,
  CalendarRange,
  RefreshCw,
  UserPlus,
  CalendarMinus,
  BookCheck,
  CalendarClock,
  CalendarX,
  GraduationCap,
  MessageSquareHeart,
  NotebookPen,
  Trophy,
  Undo2,
  UserCheck,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import type { Notification, NotificationKind } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { formatDate, formatTime } from "@/lib/format";

const ICON: Record<NotificationKind, { icon: LucideIcon; className: string }> = {
  absent: { icon: CalendarX, className: "bg-danger-bg text-danger" },
  absent_subject: { icon: CalendarX, className: "bg-danger-bg text-danger" },
  late: { icon: AlarmClock, className: "bg-warning-bg text-warning" },
  homework_new: { icon: NotebookPen, className: "bg-info-bg text-info" },
  homework_checked: { icon: BookCheck, className: "bg-success-bg text-success" },
  homework_not_done: { icon: NotebookPen, className: "bg-warning-bg text-warning" },
  homework_excused: { icon: Undo2, className: "bg-cream text-ink" },
  marks_published: { icon: GraduationCap, className: "bg-brand-50 text-brand-700" },
  remark: { icon: MessageSquareHeart, className: "bg-brand-50 text-brand-700" },
  sports: { icon: Trophy, className: "bg-orange-50 text-orange-800" },
  meeting: { icon: CalendarClock, className: "bg-info-bg text-info" },
  link_approved: { icon: UserCheck, className: "bg-success-bg text-success" },
  leave_note: { icon: CalendarMinus, className: "bg-info-bg text-info" },
  homework_redo: { icon: RefreshCw, className: "bg-info-bg text-info" },
  homework_summary: { icon: CalendarRange, className: "bg-cream text-ink" },
  homework_pattern: { icon: CalendarRange, className: "bg-warning-bg text-warning" },
  link_request: { icon: UserPlus, className: "bg-brand-50 text-brand-700" },
};

/** One line in "What's new" or Alerts. Calm wording, never shaming. */
export function NotificationItem({ n, childName }: { n: Notification; childName?: string }) {
  const t = useTranslations("notify");
  const ts = useTranslations("subjects");
  const { icon: Icon, className } = ICON[n.kind] ?? { icon: Bell, className: "bg-cream text-ink" };
  const params: Record<string, string | number> = { ...n.params, child: childName ?? "" };
  if (typeof n.params.subject === "string") params.subject = ts(n.params.subject);
  if (typeof n.params.date === "string") params.date = formatDate(n.params.date);
  const body = (
    <>
      <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-full", className)}>
        <Icon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block text-ink", !n.read && "font-semibold")}>{t(n.kind, params)}</span>
        <span className="text-sm text-muted">
          {formatDate(n.createdAt)} · {formatTime(n.createdAt)}
          {!n.read && <span className="sr-only"> · {t("unread")}</span>}
        </span>
      </span>
      {!n.read && <span aria-hidden className="mt-2 size-2.5 shrink-0 rounded-full bg-orange" />}
    </>
  );
  return n.href ? (
    <Link href={n.href} className="flex items-start gap-3 rounded-[var(--radius-md)] px-2 py-3 hover:bg-brand-50">
      {body}
    </Link>
  ) : (
    <div className="flex items-start gap-3 px-2 py-3">{body}</div>
  );
}
