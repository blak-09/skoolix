"use client";

import { ArrowLeft, CalendarCheck, Medal, NotebookPen, ThumbsUp, TriangleAlert, Trophy } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useParams } from "next/navigation";
import { PageHeader } from "@/components/layout/app-shell";
import { RemarkForm, SportsForm } from "@/components/teacher/remark-form";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, LoadingCard } from "@/components/ui/feedback";
import { QueryView } from "@/components/ui/query-view";
import { StatTile } from "@/components/ui/stat-tile";
import { useStudentProfile } from "@/lib/api/hooks";
import { formatDate } from "@/lib/format";

/** One student, for their teacher: school information only (no photo, no address). */
export default function StudentProfilePage() {
  const t = useTranslations("teacher.profile");
  const ts = useTranslations("subjects");
  const { studentId } = useParams<{ studentId: string }>();
  const q = useStudentProfile(studentId);
  const back = (
    <Link href="/teacher/students" className={buttonVariants({ variant: "ghost", size: "compact", className: "-ml-3" })}>
      <ArrowLeft aria-hidden /> {t("back")}
    </Link>
  );
  return (
    <QueryView query={q} empty={{ title: t("notFound") }} loading={<LoadingCard lines={10} />}>
      {(p) => (
        <>
          <PageHeader
            back={back}
            title={p.student.name}
            intro={t("meta", { group: p.group.name, roll: p.student.rollNo, adm: p.student.admissionNo })}
            action={<Avatar name={p.student.name} size="lg" />}
          />
          <p className="-mt-2 mb-5">
            {p.parentLinked ? <Badge tone="success">{t("parentLinked")}</Badge> : <Badge tone="neutral">{t("parentNotLinked")}</Badge>}
          </p>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label={t("attendance")} value={p.attendance.percent} suffix="%" icon={<CalendarCheck aria-hidden />} hint={t("attHint", { absent: p.attendance.absent, late: p.attendance.late })} />
            <StatTile label={t("lastTest")} value={p.marks.find((m) => m.marks !== null)?.marks ?? 0} suffix={p.marks.find((m) => m.marks !== null) ? ` / ${p.marks.find((m) => m.marks !== null)!.max}` : ""} icon={<Medal aria-hidden />} hint={p.marks.find((m) => m.marks !== null)?.title} />
            <StatTile label={t("hwDone")} value={p.homework.done} icon={<NotebookPen aria-hidden />} hint={t("hwMissed", { n: p.homework.missed })} tone={p.homework.missed >= 3 ? "warning" : "default"} />
            <StatTile label={t("remarks")} value={p.remarks.length} icon={<ThumbsUp aria-hidden />} />
          </div>

          <div className="mt-6 grid gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader title={t("marksTitle")} />
              <CardBody>
                {p.marks.length === 0 ? (
                  <EmptyState title={t("noMarks")} className="py-4" />
                ) : (
                  <ul className="divide-y divide-line">
                    {p.marks.map((m) => (
                      <li key={m.testId} className="flex items-center justify-between gap-3 py-3">
                        <span>
                          <span className="block font-medium text-ink">{m.title}</span>
                          <span className="text-sm text-body">
                            {ts(m.subjectId)} · {formatDate(m.date)}
                          </span>
                        </span>
                        {m.marks === null ? <Badge tone="warning">{t("notApproved")}</Badge> : <span className="font-display text-lg font-bold text-navy tabular-nums">{m.marks} / {m.max}</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader title={t("addRemark")} />
              <CardBody>
                <RemarkForm studentId={p.student.id} studentName={p.student.name} />
              </CardBody>
            </Card>

            <Card>
              <CardHeader title={t("remarksTitle")} />
              <CardBody>
                {p.remarks.length === 0 ? (
                  <EmptyState title={t("noRemarks")} className="py-4" />
                ) : (
                  <ul className="space-y-3">
                    {p.remarks.map((r) => (
                      <li key={r.id} className="rounded-[var(--radius-md)] border border-line p-3">
                        <div className="flex flex-wrap items-center gap-2">
                          {r.type === "positive" ? <Badge tone="success" icon={ThumbsUp}>{t("positive")}</Badge> : <Badge tone="warning" icon={TriangleAlert}>{t("attention")}</Badge>}
                          <span className="text-sm text-muted">{formatDate(r.date)}</span>
                          <span className="ml-auto text-sm text-body">{r.visibleToParent ? t("shown") : t("hidden")}</span>
                        </div>
                        <p className="mt-2 text-ink">{r.text}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader title={t("sportsTitle")} icon={<Trophy aria-hidden />} />
              <CardBody className="space-y-5">
                {p.sports.length > 0 && (
                  <ul className="divide-y divide-line">
                    {p.sports.map((s) => (
                      <li key={s.id} className="py-2">
                        <span className="font-medium text-ink">{s.event}</span> · <span className="text-body">{s.result}</span> <span className="text-sm text-muted">· {formatDate(s.date)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <SportsForm studentId={p.student.id} />
              </CardBody>
            </Card>
          </div>
        </>
      )}
    </QueryView>
  );
}
