"use client";

import { BookOpenCheck, ChevronRight, PencilLine, Plus, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { PageHeader } from "@/components/layout/app-shell";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LoadingCard } from "@/components/ui/feedback";
import { QueryView } from "@/components/ui/query-view";
import { useTeacherTests } from "@/lib/api/hooks";
import { formatDate } from "@/lib/format";

export default function TeacherTestsPage() {
  const t = useTranslations("teacher.tests");
  const ts = useTranslations("subjects");
  const q = useTeacherTests();
  const actions = (
    <div className="flex flex-wrap gap-2">
      <Link href="/teacher/tests/new" className={buttonVariants({ variant: "cta" })}>
        <Plus aria-hidden /> {t("new")}
      </Link>
      <Link href="/teacher/tests/marks" className={buttonVariants({ variant: "secondary" })}>
        <PencilLine aria-hidden /> {t("marksEntry")}
      </Link>
    </div>
  );
  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} action={actions} />
      <p className="mb-4 flex items-start gap-2 rounded-[var(--radius-md)] bg-brand-50 p-3 text-ink">
        <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-brand-700" />
        {t("rule")}
      </p>
      <QueryView query={q} empty={{ title: t("empty"), body: t("emptyBody"), icon: <BookOpenCheck aria-hidden /> }} loading={<LoadingCard lines={8} />}>
        {(rows) => (
          <ul className="space-y-3">
            {rows.map((r) => {
              const href = r.test.status === "draft" ? `/teacher/tests/new?test=${r.test.id}` : `/teacher/tests/${r.test.id}`;
              return (
                <Card as="li" key={r.test.id}>
                  <Link href={href} className="flex items-center gap-4 p-4 hover:bg-brand-50 sm:p-5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display text-lg font-bold text-navy">{r.test.title}</h2>
                        <StatusBadge status={r.test.status} />
                        {r.test.mode === "manual" && <Badge tone="neutral">{t("manual")}</Badge>}
                      </div>
                      <p className="mt-1 text-body">
                        {ts(r.test.subjectId)} · {r.group.name} · {formatDate(r.test.date)} · {t("outOf", { n: r.test.totalMarks })}
                      </p>
                      {r.test.status === "in_review" && (
                        <p className="mt-1 text-sm">
                          <span className="font-semibold text-warning">{t("look", { n: r.needsLook })}</span> · <span className="text-body">{t("confident", { n: r.confident })}</span> · <span className="text-success">{t("approved", { n: r.approved })}</span>
                        </p>
                      )}
                      {r.test.status === "draft" && <p className="mt-1 text-sm text-body">{t("draftHint")}</p>}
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
