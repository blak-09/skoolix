"use client";

import { CalendarMinus, ChevronLeft, ChevronRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { ChildScope } from "@/components/parent/child-scope";
import { Button, IconButton } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { BottomSheet } from "@/components/ui/dialog";
import { LoadingCard } from "@/components/ui/feedback";
import { Field, Input, Textarea } from "@/components/ui/field";
import { ProgressRing } from "@/components/ui/progress";
import { QueryView } from "@/components/ui/query-view";
import { toast } from "@/components/ui/toast";
import { sendLeaveNote, type ChildSummary, type DayMark } from "@/lib/api";
import { today } from "@/lib/api/access";
import { useApiMutation, useAttendanceMonth } from "@/lib/api/hooks";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";

const shift = (month: string, by: number) => {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1 + by, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};
/** The academic year starts in April: do not go back further than that. */
const yearStart = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return `${m >= 4 ? y : y - 1}-04`;
};

const STYLE: Record<DayMark, string> = {
  present: "bg-success-bg text-success border-success/30",
  absent: "bg-danger-bg text-danger border-danger/40",
  late: "bg-warning-bg text-warning border-warning/40",
  holiday: "bg-cream text-muted border-transparent",
  not_marked: "bg-surface text-muted border-line",
  future: "bg-surface text-muted border-transparent",
};
/** A letter inside each day as well as the colour, so it never relies on colour alone. */
const LETTER: Partial<Record<DayMark, string>> = { present: "P", absent: "A", late: "L" };

export default function ParentAttendancePage() {
  const t = useTranslations("parent.att");
  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      <ChildScope>{(child) => <AttendanceBody child={child} />}</ChildScope>
    </>
  );
}

function AttendanceBody({ child }: { child: ChildSummary }) {
  const t = useTranslations("parent.att");
  const locale = useLocale();
  const now = today().slice(0, 7);
  const [month, setMonth] = useState(now);
  const q = useAttendanceMonth(child.student.id, month);
  const [y, m] = month.split("-").map(Number);
  const monthName = new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { month: "long", year: "numeric" }).format(new Date(y, m - 1, 1));
  const weekdays = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", { weekday: "short" }).format(new Date(2024, 0, 1 + i)));

  return (
    <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
      <Card>
        <div className="flex items-center justify-between gap-2 px-5 pt-5">
          <IconButton label={t("prev")} variant="ghost" disabled={month <= yearStart(now)} onClick={() => setMonth(shift(month, -1))}>
            <ChevronLeft />
          </IconButton>
          <h2 className="text-xl font-bold" aria-live="polite">
            {monthName}
          </h2>
          <IconButton label={t("next")} variant="ghost" disabled={month >= now} onClick={() => setMonth(shift(month, 1))}>
            <ChevronRight />
          </IconButton>
        </div>
        <CardBody>
          <QueryView query={q} isEmpty={(d) => d.days.length === 0} empty={{ title: t("empty") }} loading={<LoadingCard lines={6} className="shadow-none" />}>
            {(d) => {
              const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7; // Monday first
              return (
                <>
                  <div role="grid" aria-label={t("calendar", { month: monthName })} className="grid grid-cols-7 gap-1.5 sm:gap-2">
                    <div role="row" className="contents">
                      {weekdays.map((w) => (
                        <span key={w} role="columnheader" className="pb-1 text-center text-xs font-semibold text-muted">
                          {w}
                        </span>
                      ))}
                    </div>
                    <div role="row" className="contents">
                      {Array.from({ length: lead }, (_, i) => (
                        <span key={`e${i}`} role="gridcell" aria-hidden />
                      ))}
                      {d.days.map((day) => (
                        <span
                          key={day.date}
                          role="gridcell"
                          className={cn("flex aspect-square min-h-10 flex-col items-center justify-center rounded-[var(--radius-md)] border text-sm font-semibold", STYLE[day.mark], day.date === today() && "ring-2 ring-navy ring-offset-1")}
                        >
                          <span className="sr-only">
                            {formatDate(day.date)}: {t(`mark.${day.mark}`)}
                          </span>
                          <span aria-hidden>{Number(day.date.slice(8))}</span>
                          {LETTER[day.mark] && (
                            <span aria-hidden className="text-[0.65rem] leading-none">
                              {LETTER[day.mark]}
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>
                  <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm text-body">
                    {(["present", "absent", "late", "holiday"] as const).map((k) => (
                      <li key={k} className="flex items-center gap-1.5">
                        <span aria-hidden className={cn("grid size-5 place-items-center rounded border text-[0.6rem] font-bold", STYLE[k])}>
                          {LETTER[k]}
                        </span>
                        {t(`mark.${k}`)}
                      </li>
                    ))}
                  </ul>
                </>
              );
            }}
          </QueryView>
        </CardBody>
      </Card>

      <div className="space-y-4">
        {q.data && (
          <Card className="flex items-center gap-5 p-5">
            <ProgressRing value={q.data.percent} label={t("percentLabel")}>
              <span className="font-display text-2xl font-bold text-navy">{q.data.percent}%</span>
            </ProgressRing>
            <dl className="grid grid-cols-[auto_auto] gap-x-4 gap-y-1">
              <dt className="text-body">{t("mark.present")}</dt>
              <dd className="font-bold tabular text-ink">{q.data.present}</dd>
              <dt className="text-body">{t("mark.absent")}</dt>
              <dd className="font-bold tabular text-ink">{q.data.absent}</dd>
              <dt className="text-body">{t("mark.late")}</dt>
              <dd className="font-bold tabular text-ink">{q.data.late}</dd>
            </dl>
          </Card>
        )}
        <Card>
          <CardHeader title={t("leaveTitle")} description={t("leaveIntro", { teacher: child.classTeacherName })} />
          <CardBody className="space-y-3">
            <LeaveNoteSheet child={child} />
            {q.data?.leaveNotes.map((n) => (
              <p key={n.id} className="rounded-[var(--radius-md)] bg-paper p-3 text-sm text-body">
                <strong className="text-ink">{n.from === n.to ? formatDate(n.from) : `${formatDate(n.from)} – ${formatDate(n.to)}`}</strong> · {n.reason}
              </p>
            ))}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

function LeaveNoteSheet({ child }: { child: ChildSummary }) {
  const t = useTranslations("parent.att");
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(today());
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const send = useApiMutation(sendLeaveNote);
  const submit = () => {
    if (to < from) return setError(t("leaveDates"));
    if (reason.trim().length < 3) return setError(t("leaveReasonError"));
    send.mutate([child.student.id, from, to, reason], {
      onSuccess: () => {
        setOpen(false);
        setReason("");
        toast(t("leaveSent", { teacher: child.classTeacherName }), { tone: "success" });
      },
      onError: () => setError(t("leaveFailed")),
    });
  };
  return (
    <BottomSheet
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        setError(null);
      }}
      trigger={
        <Button block variant="secondary" icon={<CalendarMinus aria-hidden />}>
          {t("leaveButton")}
        </Button>
      }
      title={t("leaveTitle")}
      description={t("leaveIntro", { teacher: child.classTeacherName })}
      footer={
        <Button onClick={submit} loading={send.isPending}>
          {t("leaveSend")}
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("from")}>
            <Input type="date" value={from} min={today()} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label={t("to")}>
            <Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
          </Field>
        </div>
        <Field label={t("reason")} hint={t("reasonHint")} error={error ?? undefined}>
          <Textarea rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </div>
    </BottomSheet>
  );
}
