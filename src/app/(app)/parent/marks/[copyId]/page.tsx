"use client";

import { ArrowLeft, Download, MessageCircleQuestion, Quote, ShieldCheck, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { CopyViewer, QuestionMarksList } from "@/components/features/copy-viewer";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { BottomSheet } from "@/components/ui/dialog";
import { EmptyState, LoadingCard } from "@/components/ui/feedback";
import { Field, Select, Textarea } from "@/components/ui/field";
import { QueryView } from "@/components/ui/query-view";
import { toast } from "@/components/ui/toast";
import { requestMeeting, type CheckedCopy } from "@/lib/api";
import { useApiMutation, useCheckedCopy } from "@/lib/api/hooks";
import { ApiError } from "@/lib/api/client";
import { formatDate } from "@/lib/format";

/**
 * A checked test copy, shown ONLY after the teacher approved it (the data layer
 * answers "not found" otherwise). Marks are the teacher's final marks.
 */
export default function CheckedCopyPage() {
  const t = useTranslations("parent.copy");
  const { copyId } = useParams<{ copyId: string }>();
  const copy = useCheckedCopy(copyId);
  const back = (
    <Link href="/parent/marks" className={buttonVariants({ variant: "ghost", size: "compact", className: "-ml-3" })}>
      <ArrowLeft aria-hidden /> {t("back")}
    </Link>
  );
  if (copy.isError && copy.error instanceof ApiError && copy.error.code === "not_found") {
    return (
      <>
        <PageHeader title={t("notFoundTitle")} back={back} />
        <EmptyState title={t("notFoundTitle")} body={t("notFoundBody")} />
      </>
    );
  }
  return (
    <QueryView query={copy} empty={{ title: t("notFoundTitle") }} loading={<div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]"><LoadingCard lines={8} /><LoadingCard lines={6} /></div>}>
      {(c) => <CopyBody c={c} back={back} />}
    </QueryView>
  );
}

function CopyBody({ c, back }: { c: CheckedCopy; back: React.ReactNode }) {
  const t = useTranslations("parent.copy");
  const ts = useTranslations("subjects");
  const [activeQ, setActiveQ] = useState<number | null>(null);
  const lost = c.questions.filter((q) => q.final < q.max);
  const select = (q: number) => setActiveQ((cur) => (cur === q ? null : q));
  return (
    <>
      <PageHeader
        back={back}
        title={c.test.title}
        intro={`${ts(c.test.subjectId)} · ${formatDate(c.test.date)} · ${c.studentName}`}
        action={
          <div className="flex flex-wrap gap-2 print:hidden">
            <AskAboutMark c={c} />
            <Button variant="secondary" icon={<Download aria-hidden />} onClick={() => window.print()} title={t("downloadHint")}>
              {t("download")}
            </Button>
          </div>
        }
      />
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-3">
          <CopyViewer pages={c.pages} studentName={c.studentName} activeQ={activeQ} onSelectQ={select} />
          <p className="text-sm text-muted print:hidden">{t("tapHint")}</p>
        </div>
        <div className="space-y-4">
          <Card className="p-5">
            <p className="text-sm font-semibold text-muted">{t("total")}</p>
            <p className="font-display text-4xl font-bold tabular text-navy">
              {c.total}
              <span className="text-xl text-muted"> / {c.max}</span>
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge tone="success" icon={ShieldCheck}>
                {t("approvedBy", { name: c.approvedBy })}
              </Badge>
              <Badge tone="info" icon={Sparkles}>
                {t("aiHelp")}
              </Badge>
            </div>
            <p className="mt-2 text-sm text-muted">{t("approvedOn", { date: formatDate(c.approvedAt) })}</p>
            {c.changedByTeacher > 0 && <p className="mt-2 text-sm text-body">{t("changed", { n: c.changedByTeacher })}</p>}
          </Card>

          <Card>
            <CardHeader title={t("perQuestion")} />
            <QuestionMarksList results={c.questions} activeQ={activeQ} onSelectQ={select} showFeedback={false} />
          </Card>

          <Card>
            <CardHeader title={t("lostTitle")} />
            <CardBody>
              {lost.length === 0 ? (
                <p className="text-body">{t("lostNone")}</p>
              ) : (
                <ul className="space-y-3">
                  {lost.map((q) => (
                    <li key={q.qNo}>
                      <button type="button" onClick={() => select(q.qNo)} aria-pressed={activeQ === q.qNo} className="w-full rounded-[var(--radius-md)] border border-line p-3 text-left hover:border-brand-300 aria-pressed:border-brand-600 aria-pressed:bg-brand-50">
                        <span className="flex justify-between gap-2 font-semibold text-navy">
                          <span>{t("question", { n: q.qNo })}</span>
                          <span className="text-danger">{t("lost", { n: q.max - q.final })}</span>
                        </span>
                        <span className="mt-1 block text-sm text-muted">{q.prompt}</span>
                        {q.feedback && <span className="mt-1 block text-body">{q.feedback}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title={t("comment")} icon={<Quote aria-hidden />} />
            <CardBody>
              <blockquote className="font-hand text-2xl leading-snug text-navy">“{c.comment}”</blockquote>
              <p className="mt-2 text-sm text-muted">{t("commentBy", { name: c.approvedBy })}</p>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}

/** "Ask about this mark": a short question to the subject teacher (sent as a message request). */
function AskAboutMark({ c }: { c: CheckedCopy }) {
  const t = useTranslations("parent.copy");
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState(String(c.questions.find((x) => x.final < x.max)?.qNo ?? c.questions[0]?.qNo ?? 1));
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const send = useApiMutation(requestMeeting);
  const submit = () => {
    if (text.trim().length < 3) return setError(t("askError"));
    send.mutate([c.studentId, c.test.createdBy, `${c.test.title} · ${t("question", { n: q })}: ${text.trim()}`.slice(0, 300), t("askSlot")], {
      onSuccess: () => {
        setOpen(false);
        setText("");
        toast(t("askSent", { name: c.approvedBy }), { tone: "success" });
      },
      onError: () => setError(t("askFailed")),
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
        <Button variant="primary" icon={<MessageCircleQuestion aria-hidden />}>
          {t("ask")}
        </Button>
      }
      title={t("askTitle")}
      description={t("askIntro", { name: c.approvedBy })}
      footer={
        <Button onClick={submit} loading={send.isPending}>
          {t("askSend")}
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label={t("askWhich")}>
          <Select value={q} onChange={(e) => setQ(e.target.value)}>
            {c.questions.map((x) => (
              <option key={x.qNo} value={x.qNo}>
                {t("question", { n: x.qNo })} · {x.final}/{x.max}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("askText")} hint={t("askHint")} error={error ?? undefined}>
          <Textarea rows={3} maxLength={240} value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
      </div>
    </BottomSheet>
  );
}
