"use client";

import { ArrowRight, BookOpenCheck, CalendarCheck, CalendarClock, CheckCircle2, Eye, Info, ScanLine, UserCheck, UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LoadingCard } from "@/components/ui/feedback";
import { QueryView } from "@/components/ui/query-view";
import { useMe, useTeacherToday } from "@/lib/api/hooks";
import { cn } from "@/lib/cn";

/** Teacher Today: what needs them now, each card one tap from the task. */
export default function TeacherTodayPage() {
  const t = useTranslations("teacherToday");
  const tt = useTranslations("teacher.today");
  const tn = useTranslations("notify");
  const ts = useTranslations("subjects");
  const me = useMe();
  const today = useTeacherToday();
  return (
    <>
      <PageHeader title={me.data ? t("hello", { name: me.data.name.split(" ")[0] }) : t("helloNoName")} intro={t("intro")} />
      <QueryView
        query={today}
        empty={{ title: t("emptyTitle"), body: t("emptyBody") }}
        loading={
          <div className="grid gap-4 md:grid-cols-2">
            <LoadingCard lines={4} />
            <LoadingCard lines={4} />
            <LoadingCard lines={3} />
          </div>
        }
      >
        {(d) => (
          <div className="space-y-6">
            {d.notes.length > 0 && (
              <ul className="space-y-2" aria-label={tt("notes")}>
                {d.notes.map((n) => (
                  <li key={n.id} className="flex items-start gap-3 rounded-[var(--radius-md)] border border-warning-border bg-warning-bg p-4 text-ink">
                    <Info aria-hidden className="mt-0.5 size-5 shrink-0 text-warning" />
                    <span>{tn(n.kind, n.params)}</span>
                    {n.href && (
                      <Link href={n.href} className="ml-auto shrink-0 font-semibold text-brand-700 underline-offset-4 hover:underline">
                        {tt("open")}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              {d.reviewTest ? (
                <TaskCard
                  tone="warning"
                  icon={<BookOpenCheck aria-hidden />}
                  kicker={tt("copyKicker")}
                  title={`${d.reviewTest.title} · ${d.reviewTest.groupName}`}
                  body={tt("copyBody", { copies: d.reviewTest.copies, look: d.reviewTest.needsLook })}
                  href={`/teacher/tests/${d.reviewTest.id}`}
                  cta={tt("copyCta")}
                />
              ) : (
                <TaskCard tone="success" icon={<CheckCircle2 aria-hidden />} kicker={tt("copyKicker")} title={tt("caughtUp")} body={tt("caughtUpBody")} href="/teacher/tests" cta={tt("allTests")} />
              )}

              <TaskCard
                tone={d.attendanceNotMarked.length ? "warning" : "success"}
                icon={<CalendarCheck aria-hidden />}
                kicker={t("attendance")}
                title={d.attendanceNotMarked.length ? d.attendanceNotMarked.map((g) => g.name).join(", ") : tt("attDone")}
                body={d.attendanceNotMarked.length ? tt("attBody") : tt("attDoneBody")}
                href="/teacher/attendance"
                cta={d.attendanceNotMarked.length ? tt("attCta") : tt("attOpen")}
              />

              <TaskCard
                tone={d.homeworkNeedsLook ? "warning" : "success"}
                icon={<Eye aria-hidden />}
                kicker={tt("hwKicker")}
                title={d.homeworkNeedsLook ? tt("hwTitle", { n: d.homeworkNeedsLook }) : tt("hwNone")}
                body={tt("hwBody")}
                href={d.homeworkToCheck[0] ? `/teacher/homework/${d.homeworkToCheck[0].id}` : "/teacher/homework"}
                cta={d.homeworkNeedsLook ? tt("hwCta") : tt("hwOpen")}
              >
                {d.homeworkToCheck.length > 1 && (
                  <ul className="mt-3 space-y-1 text-sm">
                    {d.homeworkToCheck.map((h) => (
                      <li key={h.id}>
                        <Link href={`/teacher/homework/${h.id}`} className="text-brand-700 underline-offset-4 hover:underline">
                          {h.title} · {h.groupName} · {tt("hwLook", { n: h.needsLook })}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </TaskCard>

              <TaskCard
                tone={d.meetingRequests ? "warning" : "default"}
                icon={<CalendarClock aria-hidden />}
                kicker={t("meetings")}
                title={d.meetingRequests ? tt("meetTitle", { n: d.meetingRequests }) : tt("meetNone")}
                body={tt("meetBody")}
                href="/teacher/meetings"
                cta={tt("meetCta")}
              />

              {d.pendingParents > 0 && (
                <TaskCard tone="warning" icon={<UserPlus aria-hidden />} kicker={tt("reqKicker")} title={t("parentsWaiting", { n: d.pendingParents })} body={tt("reqBody")} href="/teacher/requests" cta={tt("reqCta")} />
              )}

              <TaskCard tone="default" icon={<ScanLine aria-hidden />} kicker={tt("scanKicker")} title={tt("scanTitle")} body={tt("scanBody")} href="/teacher/scan" cta={tt("scanCta")} />
            </div>

            <section aria-labelledby="my-classes">
              <h2 id="my-classes" className="mb-3 text-xl font-semibold">
                {t("classes")}
              </h2>
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {d.classes.map((c) => (
                  <Card as="li" key={c.group.id} className="p-5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-display text-xl font-bold text-navy">{c.group.name}</p>
                      {c.isClassTeacher && (
                        <Badge tone="brand" icon={UserCheck}>
                          {t("classTeacher")}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-body">{c.subjects.map((s) => ts(s)).join(", ") || t("noSubject")}</p>
                    {c.group.schedule && <p className="mt-1 text-sm text-body">{c.group.schedule}</p>}
                    <p className="mt-2 text-sm text-muted">{t("students", { n: c.students })}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link href={`/teacher/attendance?group=${c.group.id}`} className={buttonVariants({ variant: "secondary", size: "compact" })}>
                        {tt("attShort")}
                      </Link>
                      <Link href={`/teacher/students?group=${c.group.id}`} className={buttonVariants({ variant: "ghost", size: "compact" })}>
                        {tt("studentsShort")}
                      </Link>
                    </div>
                  </Card>
                ))}
              </ul>
            </section>
          </div>
        )}
      </QueryView>
    </>
  );
}

function TaskCard({ tone, icon, kicker, title, body, href, cta, children }: { tone: "warning" | "success" | "default"; icon: ReactNode; kicker: string; title: string; body: string; href: string; cta: string; children?: ReactNode }) {
  return (
    <Card className={cn("flex flex-col p-5", tone === "warning" && "border-l-4 border-l-orange-400", tone === "success" && "border-l-4 border-l-success")}>
      <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted">
        <span className={cn("grid size-8 place-items-center rounded-full [&>svg]:size-4", tone === "warning" ? "bg-warning-bg text-warning" : tone === "success" ? "bg-success-bg text-success" : "bg-brand-50 text-brand-700")}>{icon}</span>
        {kicker}
      </div>
      <h2 className="mt-3 font-display text-lg font-bold text-navy">{title}</h2>
      <p className="mt-1 text-body">{body}</p>
      {children}
      <div className="mt-auto pt-4">
        <Link href={href} className={buttonVariants({ variant: tone === "warning" ? "primary" : "secondary", size: "compact" })}>
          {cta} <ArrowRight aria-hidden />
        </Link>
      </div>
    </Card>
  );
}
