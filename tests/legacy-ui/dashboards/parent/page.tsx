"use client";

import { CalendarCheck, CalendarClock, Camera, GraduationCap, MessageSquareHeart, NotebookPen } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { PageHeader } from "@/components/layout/app-shell";
import { NotificationItem } from "@/components/features/notification-item";
import { ChildScope, firstName } from "@/components/parent/child-scope";
import { MarksTrend } from "@/components/parent/marks-trend";
import { Avatar } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, LoadingCard } from "@/components/ui/feedback";
import { QueryView } from "@/components/ui/query-view";
import { StatTile } from "@/components/ui/stat-tile";
import { useParentHome } from "@/lib/api/hooks";
import { formatDate, formatTime } from "@/lib/format";

/** Parent home: one child at a glance. */
export default function ParentHomePage() {
  const t = useTranslations("parentHome");
  return (
    <>
      <PageHeader
        title={t("title")}
        intro={t("intro")}
        action={
          <Link href="/parent/meetings" className={buttonVariants({ variant: "secondary" })}>
            <CalendarClock aria-hidden /> {t("requestMeeting")}
          </Link>
        }
      />
      <ChildScope>{(child) => <ChildHome studentId={child.student.id} />}</ChildScope>
    </>
  );
}

function ChildHome({ studentId }: { studentId: string }) {
  const t = useTranslations("parentHome");
  const ts = useTranslations("subjects");
  const home = useParentHome(studentId);
  return (
    <QueryView query={home} empty={{ title: t("noChildTitle") }} loading={<div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">{[1, 2, 3, 4].map((i) => <LoadingCard key={i} lines={2} />)}</div>}>
      {(h) => {
        const open = h.homeworkDue.filter((x) => x.submission.status === "not_submitted");
        const child = firstName(h.child.student.name);
        return (
          <div className="space-y-6">
            <Card className="flex items-center gap-4 p-5">
              <Avatar name={h.child.student.name} size="lg" />
              <div className="min-w-0">
                <p className="font-display text-xl font-bold text-navy">{h.child.student.name}</p>
                <p className="text-body">{t("childLine", { kind: h.child.group.kind, group: h.child.group.name, teacher: h.child.classTeacherName })}</p>
              </div>
            </Card>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <Link href="/parent/attendance" className="rounded-[var(--radius-lg)]">
                <StatTile className="h-full" label={t("attendance")} value={h.attendance.percent} suffix="%" icon={<CalendarCheck aria-hidden />} hint={t("attendanceHint", { absent: h.attendance.absent, late: h.attendance.late })} />
              </Link>
              <Link href="/parent/homework" className="rounded-[var(--radius-lg)]">
                <StatTile className="h-full" label={t("homeworkDue")} value={open.length} icon={<NotebookPen aria-hidden />} tone={open.length ? "warning" : "success"} hint={open.length ? t("homeworkHint") : t("homeworkNone")} />
              </Link>
              <Link href="/parent/marks" className="rounded-[var(--radius-lg)]">
                <StatTile className="h-full" label={t("latestMarks")} value={h.latestMarks[0] ? Math.round((h.latestMarks[0].marks / h.latestMarks[0].test.totalMarks) * 100) : 0} suffix="%" icon={<GraduationCap aria-hidden />} hint={h.latestMarks[0] ? `${ts(h.latestMarks[0].test.subjectId)} · ${h.latestMarks[0].test.title.split(":")[0]}` : undefined} />
              </Link>
              <Link href="/parent/remarks" className="rounded-[var(--radius-lg)]">
                <StatTile className="h-full" label={t("behaviour")} value={h.behaviour.positive} icon={<MessageSquareHeart aria-hidden />} tone="success" hint={t("behaviourHint", { n: h.behaviour.attention })} />
              </Link>
            </div>

            {open.length > 0 && (
              <Card>
                <CardHeader title={t("dueTitle")} />
                <ul className="divide-y divide-line">
                  {open.map(({ assignment: a, submission: s }) => (
                    <li key={a.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-ink">{a.title}</span>
                        <span className="text-sm text-muted">
                          {ts(a.subjectId)} · {t("dueOn", { date: formatDate(a.dueAt), time: formatTime(a.dueAt) })}
                        </span>
                      </span>
                      <StatusBadge status="pending" />
                      <Link href={`/parent/homework/upload?submission=${s.id}`} className={buttonVariants({ variant: "cta", size: "compact" })}>
                        <Camera aria-hidden /> {t("upload", { child })}
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            <div className="grid gap-5 lg:grid-cols-[1fr_1.3fr]">
              <Card>
                <CardHeader title={t("trend")} description={t("trendHint")} />
                <CardBody>{h.marksTrend.length ? <MarksTrend points={h.marksTrend} label={t("trend")} valueLabel={t("ofTotal")} /> : <p className="text-body">{t("trendEmpty")}</p>}</CardBody>
              </Card>
              <Card>
                <CardHeader
                  title={t("whatsNew")}
                  action={
                    <Link href="/parent/alerts" className={buttonVariants({ variant: "link" })}>
                      {t("seeAll")}
                    </Link>
                  }
                />
                <CardBody className="pt-2">
                  {h.feed.length === 0 ? (
                    <EmptyState title={t("feedEmpty")} />
                  ) : (
                    <ul className="divide-y divide-line">
                      {h.feed.map((n) => (
                        <li key={n.id}>
                          <NotificationItem n={n} childName={child} />
                        </li>
                      ))}
                    </ul>
                  )}
                </CardBody>
              </Card>
            </div>
          </div>
        );
      }}
    </QueryView>
  );
}
