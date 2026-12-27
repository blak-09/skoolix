"use client";

import { ChevronRight, FileCheck2, GraduationCap } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { PageHeader } from "@/components/layout/app-shell";
import { ChildScope } from "@/components/parent/child-scope";
import { MarksTrend } from "@/components/parent/marks-trend";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { LoadingCard } from "@/components/ui/feedback";
import { ProgressBar } from "@/components/ui/progress";
import { QueryView } from "@/components/ui/query-view";
import { useParentMarks } from "@/lib/api/hooks";
import { formatDate } from "@/lib/format";

/** Marks: published test results only. Tests still with the teacher do not appear. */
export default function ParentMarksPage() {
  const t = useTranslations("parent.marks");
  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      <ChildScope>{(child) => <MarksBody studentId={child.student.id} />}</ChildScope>
    </>
  );
}

function MarksBody({ studentId }: { studentId: string }) {
  const t = useTranslations("parent.marks");
  const ts = useTranslations("subjects");
  const marks = useParentMarks(studentId);
  return (
    <QueryView
      query={marks}
      isEmpty={(d) => d.rows.length === 0}
      empty={{ title: t("emptyTitle"), body: t("emptyBody"), icon: <GraduationCap aria-hidden /> }}
      loading={<div className="grid gap-4 lg:grid-cols-2"><LoadingCard lines={4} /><LoadingCard lines={4} /></div>}
    >
      {(d) => {
        // One point per test round ("Unit test 1"), all subjects together, oldest first.
        const rounds = new Map<string, { sum: number; max: number }>();
        for (const r of [...d.rows].reverse()) {
          const k = r.title.split(":")[0];
          const v = rounds.get(k) ?? { sum: 0, max: 0 };
          rounds.set(k, { sum: v.sum + r.marks, max: v.max + r.max });
        }
        const trend = [...rounds.entries()].map(([label, v]) => ({ label, percent: Math.round((v.sum / v.max) * 100) }));
        return (
          <div className="space-y-6">
            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader title={t("bySubject")} />
                <CardBody className="space-y-4">
                  {d.subjects.map((s) => (
                    <ProgressBar key={s.subjectId} value={s.percent} label={`${ts(s.subjectId)} · ${t("tests", { n: s.tests })}`} tone={s.percent < 40 ? "warning" : "brand"} />
                  ))}
                </CardBody>
              </Card>
              <Card>
                <CardHeader title={t("trend")} description={t("trendHint")} />
                <CardBody>
                  <MarksTrend points={trend} label={t("trend")} valueLabel={t("ofTotal")} />
                </CardBody>
              </Card>
            </div>
            <Card>
              <CardHeader title={t("allTests")} />
              <ul className="divide-y divide-line">
                {d.rows.map((r) => (
                  <li key={r.testId}>
                    <Link href={`/parent/marks/${r.copyId}`} className="flex items-center gap-4 px-5 py-4 hover:bg-brand-50">
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <Badge tone="brand">{ts(r.subjectId)}</Badge>
                          <span className="text-sm text-muted">{formatDate(r.date)}</span>
                        </span>
                        <span className="mt-1 block font-semibold text-ink">{r.title}</span>
                        <span className="mt-0.5 inline-flex items-center gap-1 text-sm text-brand-700">
                          <FileCheck2 className="size-4" aria-hidden /> {t("viewCopy")}
                        </span>
                      </span>
                      <span className="text-right">
                        <span className="block font-display text-2xl font-bold tabular text-navy">
                          {r.marks}
                          <span className="text-base text-muted">/{r.max}</span>
                        </span>
                        <span className="text-sm text-muted">{Math.round((r.marks / r.max) * 100)}%</span>
                      </span>
                      <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        );
      }}
    </QueryView>
  );
}
