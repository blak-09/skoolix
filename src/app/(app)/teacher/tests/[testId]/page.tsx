"use client";

import { ArrowLeft, Check, CheckCheck, ChevronLeft, ChevronRight, RotateCcw, ShieldCheck, Sparkles, UserCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { ConfidenceBadge } from "@/components/features/confidence-badge";
import { CopyViewer } from "@/components/features/copy-viewer";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Modal } from "@/components/ui/dialog";
import { EmptyState, LoadingCard } from "@/components/ui/feedback";
import { Field, Textarea } from "@/components/ui/field";
import { QueryView } from "@/components/ui/query-view";
import { Stepper } from "@/components/ui/stepper";
import { toast } from "@/components/ui/toast";
import { approveConfidentCopies, approveTestCopy, reopenTestCopy, type ReviewCopy, type TestReview } from "@/lib/api";
import { ApiError } from "@/lib/api/client";
import { useApiMutation, useTestReview } from "@/lib/api/hooks";
import { CONFIDENCE_THRESHOLD } from "@/lib/ai-rules";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";

/**
 * Test review. Red marks and numbers are AI suggestions. The marks the teacher
 * approves are the only marks a parent will ever see; nothing reaches them before.
 */
export default function TestReviewPage() {
  const t = useTranslations("teacher.review");
  const { testId } = useParams<{ testId: string }>();
  const q = useTestReview(testId);
  const back = (
    <Link href="/teacher/tests" className={buttonVariants({ variant: "ghost", size: "compact", className: "-ml-3" })}>
      <ArrowLeft aria-hidden /> {t("back")}
    </Link>
  );
  if (q.isError && q.error instanceof ApiError && q.error.code === "not_found") {
    return (
      <>
        <PageHeader back={back} title={t("notFound")} />
        <EmptyState title={t("notFound")} body={t("notFoundBody")} />
      </>
    );
  }
  return (
    <QueryView query={q} empty={{ title: t("notFound") }} loading={<div className="grid gap-4 lg:grid-cols-[16rem_1fr_22rem]"><LoadingCard lines={10} /><LoadingCard lines={12} /><LoadingCard lines={10} /></div>}>
      {(d) => <Review d={d} back={back} />}
    </QueryView>
  );
}

function Review({ d, back }: { d: TestReview; back: React.ReactNode }) {
  const t = useTranslations("teacher.review");
  const ts = useTranslations("subjects");
  const [selectedId, setSelectedId] = useState(d.copies[0]?.copy.id ?? null);
  const [confirmBulk, setConfirmBulk] = useState(false);
  const bulk = useApiMutation(approveConfidentCopies);
  const open = d.copies.filter((c) => c.copy.status !== "approved");
  const confident = open.filter((c) => !c.needsLook);
  const approved = d.copies.length - open.length;
  const idx = Math.max(0, d.copies.findIndex((c) => c.copy.id === selectedId));
  const current = d.copies[idx];
  const manual = d.test.mode === "manual";

  const approveAll = () =>
    bulk.mutate([d.test.id], {
      onSuccess: (r) => {
        setConfirmBulk(false);
        toast(t("bulkDone", { n: r.approved }), { tone: "success" });
      },
      onError: () => toast(t("failed"), { tone: "warning" }),
    });

  return (
    <>
      <PageHeader back={back} title={d.test.title} intro={`${ts(d.test.subjectId)} · ${d.group.name} · ${formatDate(d.test.date)} · ${t("outOf", { n: d.test.totalMarks })}`} />
      <p className="mb-4 flex items-start gap-2 rounded-[var(--radius-md)] border border-brand-200 bg-brand-50 p-3 text-ink">
        <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-brand-700" />
        <span>
          <strong>{t("ruleTitle")}</strong> {t("rule")}
        </span>
      </p>
      <p className="mb-4 text-body" role="status">
        {t("progress", { approved, total: d.copies.length, look: open.filter((c) => c.needsLook).length })}
      </p>

      {d.copies.length === 0 ? (
        <EmptyState title={t("noCopies")} />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)_23rem]">
          <Card className="min-w-0 lg:row-span-2 xl:row-span-1">
            <CardHeader title={t("copies", { n: d.copies.length })} level={2} />
            {confident.length > 0 && !manual && (
              <div className="px-4 pb-3">
                <Button block variant="secondary" size="compact" icon={<CheckCheck aria-hidden />} onClick={() => setConfirmBulk(true)}>
                  {t("approveConfident", { n: confident.length })}
                </Button>
              </div>
            )}
            <ul className="max-h-[28rem] divide-y divide-line overflow-y-auto lg:max-h-[70vh]">
              {d.copies.map((c) => (
                <li key={c.copy.id}>
                  <button type="button" aria-pressed={c.copy.id === current.copy.id} onClick={() => setSelectedId(c.copy.id)} className="flex min-h-12 w-full items-center gap-2 px-4 py-2 text-left hover:bg-brand-50 aria-pressed:bg-brand-50">
                    <span className="w-6 shrink-0 text-sm tabular-nums text-body">{c.student.rollNo}</span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{c.student.name}</span>
                    {c.copy.status === "approved" ? (
                      <Badge tone="success" icon={UserCheck}>{t("approved")}</Badge>
                    ) : c.needsLook ? (
                      <Badge tone="warning">{t("pleaseCheck")}</Badge>
                    ) : (
                      <Badge tone="brand">{t("confident")}</Badge>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </Card>

          <CopyPanel key={`${current.copy.id}-${current.copy.status}`} c={current} d={d} index={idx} onPrev={() => setSelectedId(d.copies[Math.max(0, idx - 1)].copy.id)} onNext={() => setSelectedId(d.copies[Math.min(d.copies.length - 1, idx + 1)].copy.id)} />
        </div>
      )}

      <Modal
        open={confirmBulk}
        onOpenChange={setConfirmBulk}
        title={t("bulkTitle", { n: confident.length })}
        description={t("bulkBody")}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmBulk(false)}>
              {t("cancel")}
            </Button>
            <Button icon={<CheckCheck aria-hidden />} loading={bulk.isPending} onClick={approveAll}>
              {t("bulkConfirm", { n: confident.length })}
            </Button>
          </>
        }
      />
    </>
  );
}

function CopyPanel({ c, d, index, onPrev, onNext }: { c: ReviewCopy; d: TestReview; index: number; onPrev: () => void; onNext: () => void }) {
  const t = useTranslations("teacher.review");
  const tf = useTranslations("teacher.flag");
  const tv = useTranslations("verdict");
  const copy = c.copy;
  const isApproved = copy.status === "approved";
  const ai = new Map(copy.ai.questions.map((q) => [q.qNo, q]));
  const start = copy.review?.marks ?? copy.draft?.marks ?? Object.fromEntries(d.test.questions.map((q) => [q.no, ai.get(q.no)?.marks ?? 0]));
  const [marks, setMarks] = useState<Record<number, number>>(start);
  const [comment, setComment] = useState(copy.review?.comment ?? copy.draft?.comment ?? "");
  const [activeQ, setActiveQ] = useState<number | null>(null);
  const approve = useApiMutation(approveTestCopy);
  const reopen = useApiMutation(reopenTestCopy);
  const total = d.test.questions.reduce((s, q) => s + (marks[q.no] ?? 0), 0);
  const changed = d.test.questions.filter((q) => marks[q.no] !== ai.get(q.no)?.marks).length;
  const first = c.student.name.split(" ")[0];

  const doApprove = () =>
    approve.mutate([copy.id, marks, comment], {
      onSuccess: () => {
        toast(t("approvedToast", { name: first }), { tone: "success" });
      },
      onError: () => toast(t("failed"), { tone: "warning" }),
    });

  return (
    <>
      <section aria-label={t("copyOf", { name: c.student.name })} className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="compact" icon={<ChevronLeft aria-hidden />} onClick={onPrev} disabled={index === 0} aria-label={t("prev")} />
          <p className="min-w-0 flex-1 text-body">
            {t("copyN", { n: index + 1, total: d.copies.length })} · <strong className="text-navy">{c.student.name}</strong>
          </p>
          <Button variant="ghost" size="compact" icon={<ChevronRight aria-hidden />} onClick={onNext} disabled={index === d.copies.length - 1} aria-label={t("next")} />
        </div>
        {copy.pages.length > 0 ? (
          <>
            <CopyViewer pages={copy.pages} studentName={c.student.name} activeQ={activeQ} onSelectQ={(q) => setActiveQ((x) => (x === q ? null : q))} />
            <p className="text-sm text-muted">{t("redMarks")}</p>
          </>
        ) : (
          <EmptyState title={t("noPages")} />
        )}
      </section>

      <Card className="min-w-0 lg:col-start-2 xl:col-start-auto">
        <CardHeader
          title={t("marksTitle")}
          description={isApproved ? t("approvedOn", { date: formatDate(copy.review!.approvedAt) }) : t("marksIntro")}
          action={copy.ai.questions.length > 0 ? <ConfidenceBadge value={copy.ai.confidence} /> : undefined}
        />
        <CardBody className="space-y-4">
          {copy.ai.flagReason && !isApproved && <p className="rounded-[var(--radius-md)] bg-warning-bg p-3 text-ink">{tf(copy.ai.flagReason)}</p>}
          {copy.reopenedAt && !isApproved && <p className="rounded-[var(--radius-md)] bg-info-bg p-3 text-ink">{t("reopenedNote")}</p>}
          <ol className="space-y-3">
            {d.test.questions.map((q) => {
              const r = ai.get(q.no);
              const low = r && r.confidence < CONFIDENCE_THRESHOLD;
              return (
                <li key={q.no} className={cn("rounded-[var(--radius-md)] border p-3", activeQ === q.no ? "border-brand-600 ring-2 ring-brand-600" : low && !isApproved ? "border-warning-border" : "border-line")}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button type="button" className="font-semibold text-navy underline-offset-4 hover:underline" onClick={() => setActiveQ((x) => (x === q.no ? null : q.no))}>
                      Q{q.no}
                    </button>
                    {low && !isApproved && <Badge tone="warning">{t("pleaseCheck")}</Badge>}
                    {isApproved ? (
                      <span className="font-display text-lg font-bold text-navy tabular-nums">
                        {marks[q.no]} / {q.marks}
                      </span>
                    ) : (
                      <Stepper value={marks[q.no] ?? 0} onChange={(v) => setMarks((m) => ({ ...m, [q.no]: v }))} max={q.marks} label={t("marksFor", { n: q.no })} />
                    )}
                  </div>
                  {r && (
                    <div className="mt-2 space-y-1 text-sm text-body">
                      <p>
                        <Sparkles aria-hidden className="mr-1 inline size-4 text-brand-700" />
                        {t("aiSuggested", { marks: r.marks, verdict: tv(r.verdict), pct: Math.round(r.confidence * 100) })}
                      </p>
                      {r.read && <p>{t("read", { text: r.read })}</p>}
                      {r.feedback && <p>{t("reason", { text: r.feedback })}</p>}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          <div className="flex items-baseline justify-between border-t border-line pt-3" aria-live="polite">
            <span className="font-semibold text-navy">{t("finalTotal")}</span>
            <span className="font-display text-2xl font-bold text-navy tabular-nums">
              {total} / {d.test.totalMarks}
            </span>
          </div>
          {!isApproved && changed > 0 && <p className="text-sm text-body">{t("changed", { n: changed })}</p>}
          {isApproved ? (
            <>
              {copy.review?.comment && <p className="rounded-[var(--radius-md)] bg-brand-50 p-3 text-body">“{copy.review.comment}”</p>}
              <p className="flex items-center gap-2 font-semibold text-success">
                <UserCheck aria-hidden className="size-5" /> {t("approvedNote", { name: first })}
              </p>
              <Button variant="ghost" icon={<RotateCcw aria-hidden />} loading={reopen.isPending} onClick={() => reopen.mutate([copy.id], { onSuccess: () => toast(t("reopenedToast"), { tone: "info" }) })}>
                {t("reopen")}
              </Button>
              <p className="text-sm text-muted">{t("reopenNote")}</p>
            </>
          ) : (
            <>
              <Field label={t("comment")} hint={t("commentHint")}>
                <Textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={300} rows={2} />
              </Field>
              <Button block size="lg" icon={<Check aria-hidden />} loading={approve.isPending} onClick={doApprove}>
                {t("approve")}
              </Button>
              <p className="text-sm text-muted">{t("approveNote")}</p>
            </>
          )}
        </CardBody>
      </Card>
    </>
  );
}
