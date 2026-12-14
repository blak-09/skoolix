"use client";

import { Camera, NotebookPen, Sparkles, UserCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { ChildScope, firstName } from "@/components/parent/child-scope";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState, LoadingCard } from "@/components/ui/feedback";
import { QueryView } from "@/components/ui/query-view";
import type { ChildSummary, HomeworkItem } from "@/lib/api";
import { useParentHomework } from "@/lib/api/hooks";
import { formatDate, formatTime } from "@/lib/format";

type Filter = "todo" | "waiting" | "checked" | "all";
const IN: Record<Filter, (i: HomeworkItem) => boolean> = {
  todo: (i) => i.canUpload,
  waiting: (i) => ["submitted", "checking", "needs_teacher"].includes(i.submission.status),
  checked: (i) => ["checked", "late"].includes(i.submission.status),
  all: () => true,
};

export default function ParentHomeworkPage() {
  const t = useTranslations("parent.hw");
  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      <ChildScope>{(child) => <HomeworkBody child={child} />}</ChildScope>
    </>
  );
}

function HomeworkBody({ child }: { child: ChildSummary }) {
  const t = useTranslations("parent.hw");
  const list = useParentHomework(child.student.id);
  const [filter, setFilter] = useState<Filter>("todo");
  return (
    <QueryView query={list} empty={{ title: t("emptyTitle"), body: t("emptyBody"), icon: <NotebookPen aria-hidden /> }} loading={<div className="space-y-3">{[1, 2, 3].map((i) => <LoadingCard key={i} lines={2} />)}</div>}>
      {(items) => {
        const shown = items.filter(IN[filter]);
        return (
          <div className="space-y-4">
            <div role="group" aria-label={t("filter")} className="flex flex-wrap gap-2">
              {(["todo", "waiting", "checked", "all"] as const).map((f) => (
                <Chip key={f} selected={filter === f} onClick={() => setFilter(f)}>
                  {t(`filters.${f}`)} <span className="tabular">({items.filter(IN[f]).length})</span>
                </Chip>
              ))}
            </div>
            {shown.length === 0 ? (
              <EmptyState title={t(`none.${filter}`)} icon={<NotebookPen aria-hidden />} />
            ) : (
              <ul className="space-y-3">
                {shown.map((i) => (
                  <li key={i.assignment.id}>
                    <HomeworkCard item={i} child={firstName(child.student.name)} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      }}
    </QueryView>
  );
}

function HomeworkCard({ item, child }: { item: HomeworkItem; child: string }) {
  const t = useTranslations("parent.hw");
  const ts = useTranslations("subjects");
  const { assignment: a, submission: s } = item;
  const overdue = s.status === "not_submitted" && new Date(a.dueAt) < new Date();
  return (
    <Card as="article" className="p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
            <Badge tone="brand">{ts(a.subjectId)}</Badge>
            {t("due", { date: formatDate(a.dueAt), time: formatTime(a.dueAt) })} · {item.teacher}
          </p>
          <h2 className="mt-1.5 text-lg font-bold text-navy">{a.title}</h2>
          <p className="mt-0.5 text-sm text-body">{a.instructions}</p>
        </div>
        <StatusBadge status={s.status === "not_submitted" && !overdue ? "pending" : s.status} />
      </div>

      {item.canUpload && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Link href={`/parent/homework/upload?submission=${s.id}`} className={buttonVariants({ variant: "cta" })}>
            <Camera aria-hidden /> {t("upload")}
          </Link>
          <span className="text-sm text-body">{overdue ? t("lateOk", { child }) : t("uploadHint", { child })}</span>
        </div>
      )}

      {(s.status === "checked" || s.status === "late") && s.result && (
        <div className="mt-4 flex flex-wrap items-start gap-4 rounded-[var(--radius-md)] bg-success-bg/60 p-3">
          <p className="font-display text-2xl font-bold tabular text-navy">
            {s.result.marks}
            <span className="text-base text-muted">/{s.result.max}</span>
          </p>
          <div className="min-w-0 flex-1">
            <p className="text-ink">{s.result.feedback}</p>
            <p className="mt-1 inline-flex items-center gap-1 text-sm text-body">
              {s.result.source === "ai" ? <Sparkles className="size-4" aria-hidden /> : <UserCheck className="size-4" aria-hidden />}
              {s.result.source === "ai" ? t("aiHelp") : t("byTeacher")}
            </p>
          </div>
        </div>
      )}
      {s.status === "needs_teacher" && <p className="mt-3 text-body">{t("withTeacher", { teacher: item.teacher })}</p>}
      {s.status === "checking" && <p className="mt-3 text-body">{t("checking")}</p>}
      {s.status === "excused" && <p className="mt-3 text-body">{t("excused", { reason: s.excuseReason ?? "" })}</p>}
    </Card>
  );
}
