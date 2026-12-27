"use client";

import { ChevronRight, NotebookPen, Plus, Sparkles, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { PageHeader } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LoadingCard } from "@/components/ui/feedback";
import { QueryView } from "@/components/ui/query-view";
import { useTeacherHomework } from "@/lib/api/hooks";
import { formatDate, formatTime } from "@/lib/format";

export default function TeacherHomeworkPage() {
  const t = useTranslations("teacher.hw");
  const ts = useTranslations("subjects");
  const q = useTeacherHomework();
  const newBtn = (
    <Link href="/teacher/homework/new" className={buttonVariants({ variant: "cta" })}>
      <Plus aria-hidden /> {t("new")}
    </Link>
  );
  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} action={newBtn} />
      <QueryView query={q} empty={{ title: t("empty"), body: t("emptyBody"), icon: <NotebookPen aria-hidden />, action: newBtn }} loading={<LoadingCard lines={8} />}>
        {(rows) => (
          <ul className="space-y-3">
            {rows.map(({ assignment: a, group, counts: c }) => {
              const due = new Date(a.dueAt);
              const open = due > new Date();
              return (
                <Card as="li" key={a.id}>
                  <Link href={`/teacher/homework/${a.id}`} className="flex items-center gap-4 p-4 hover:bg-brand-50 sm:p-5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display text-lg font-bold text-navy">{a.title}</h2>
                        {a.checkMode === "ai_auto" ? (
                          <Badge tone="brand" icon={Sparkles}>{t("aiChecks")}</Badge>
                        ) : (
                          <Badge tone="neutral" icon={UserRound}>{t("iCheck")}</Badge>
                        )}
                      </div>
                      <p className="mt-1 text-body">
                        {ts(a.subjectId)} · {group.name} · {open ? t("dueOn", { date: formatDate(a.dueAt), time: formatTime(a.dueAt) }) : t("wasDue", { date: formatDate(a.dueAt) })}
                      </p>
                      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                        <span className="text-success">{t("cChecked", { n: c.checked })}</span>
                        {c.needsLook > 0 && <span className="font-semibold text-warning">{t("cLook", { n: c.needsLook })}</span>}
                        <span className="text-body">{open ? t("cWaiting", { n: c.notSubmitted }) : t("cNot", { n: c.notSubmitted })}</span>
                        {c.excused > 0 && <span className="text-body">{t("cExcused", { n: c.excused })}</span>}
                      </p>
                    </div>
                    <ChevronRight aria-hidden className="size-5 shrink-0 text-muted" />
                  </Link>
                </Card>
              );
            })}
          </ul>
        )}
      </QueryView>
    </>
  );
}
