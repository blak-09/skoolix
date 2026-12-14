"use client";

import { Eye, MessageSquareHeart, Smile } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { ChildScope } from "@/components/parent/child-scope";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState, LoadingCard } from "@/components/ui/feedback";
import { QueryView } from "@/components/ui/query-view";
import { useParentRemarks } from "@/lib/api/hooks";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";

type Filter = "all" | "positive" | "attention";

/** Remarks and behaviour notes the teacher chose to share. Calm wording, never shaming. */
export default function ParentRemarksPage() {
  const t = useTranslations("parent.remarks");
  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      <ChildScope>{(child) => <RemarksBody studentId={child.student.id} />}</ChildScope>
    </>
  );
}

function RemarksBody({ studentId }: { studentId: string }) {
  const t = useTranslations("parent.remarks");
  const q = useParentRemarks(studentId);
  const [filter, setFilter] = useState<Filter>("all");
  return (
    <QueryView query={q} empty={{ title: t("emptyTitle"), body: t("emptyBody"), icon: <MessageSquareHeart aria-hidden /> }} loading={<div className="space-y-3">{[1, 2, 3].map((i) => <LoadingCard key={i} lines={2} />)}</div>}>
      {(list) => {
        const shown = list.filter((r) => filter === "all" || r.type === filter);
        return (
          <div className="space-y-4">
            <div role="group" aria-label={t("filter")} className="flex flex-wrap gap-2">
              {(["all", "positive", "attention"] as const).map((f) => (
                <Chip key={f} selected={filter === f} onClick={() => setFilter(f)}>
                  {t(`filters.${f}`)} <span className="tabular">({list.filter((r) => f === "all" || r.type === f).length})</span>
                </Chip>
              ))}
            </div>
            {shown.length === 0 ? (
              <EmptyState title={t("noneFilter")} />
            ) : (
              <ul className="space-y-3">
                {shown.map((r) => {
                  const good = r.type === "positive";
                  const Icon = good ? Smile : Eye;
                  return (
                    <li key={r.id}>
                      <Card as="article" className="flex gap-4 p-4 sm:p-5">
                        <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-full", good ? "bg-success-bg text-success" : "bg-warning-bg text-warning")}>
                          <Icon className="size-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-2">
                            <Badge tone={good ? "success" : "warning"}>{t(`type.${r.type}`)}</Badge>
                            <Badge tone="neutral">{t(`category.${r.category}`)}</Badge>
                          </p>
                          <p className="mt-2 text-lg text-ink">{r.text}</p>
                          <p className="mt-1 text-sm text-muted">
                            {r.teacher} · {formatDate(r.date)}
                          </p>
                        </div>
                      </Card>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      }}
    </QueryView>
  );
}
