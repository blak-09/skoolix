"use client";

import { ArrowLeft, BellRing, Check, Columns2, Eye, Loader2, RefreshCw, Sparkles, Undo2, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useRef, useState } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { ConfidenceBadge } from "@/components/features/confidence-badge";
import { CopyViewer, QuestionMarksList } from "@/components/features/copy-viewer";
import { SheetImage } from "@/components/features/sheet-image";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { Modal } from "@/components/ui/dialog";
import { EmptyState, LoadingCard } from "@/components/ui/feedback";
import { Field, Textarea } from "@/components/ui/field";
import { QueryView } from "@/components/ui/query-view";
import { Stepper } from "@/components/ui/stepper";
import { toast } from "@/components/ui/toast";
import { acceptHomework, askRedo, excuseHomework, reopenSubmission, sendNotDoneAlerts, type CheckRow, type HomeworkCheck, type HomeworkStatus } from "@/lib/api";
import { ApiError } from "@/lib/api/client";
import { useApiMutation, useHomeworkCheck } from "@/lib/api/hooks";
import { cn } from "@/lib/cn";
import { formatDate, formatTime } from "@/lib/format";

type Filter = "all" | "look" | "checked" | "not" | "excused";
const IN: Record<Filter, HomeworkStatus[]> = {
  all: [],
  look: ["needs_teacher"],
  checked: ["checked", "late"],
  not: ["not_submitted"],
  excused: ["excused"],
};

export default function HomeworkCheckPage() {
  const t = useTranslations("teacher.check");
  const { assignmentId } = useParams<{ assignmentId: string }>();
  const q = useHomeworkCheck(assignmentId);
  const back = (
    <Link href="/teacher/homework" className={buttonVariants({ variant: "ghost", size: "compact", className: "-ml-3" })}>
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
    <QueryView query={q} empty={{ title: t("notFound") }} loading={<div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]"><LoadingCard lines={10} /><LoadingCard lines={10} /></div>}>
      {(d) => <CheckBody d={d} back={back} />}
    </QueryView>
  );
}

function CheckBody({ d, back }: { d: HomeworkCheck; back: React.ReactNode }) {
  const t = useTranslations("teacher.check");
  const ts = useTranslations("subjects");
  const tst = useTranslations("status");
  const a = d.assignment;
  const [filter, setFilter] = useState<Filter>(d.counts.needsLook ? "look" : "all");
  const [selectedId, setSelectedId] = useState<string | null>(d.rows.find((r) => r.submission.status === "needs_teacher")?.submission.id ?? null);
  const detailRef = useRef<HTMLDivElement>(null);
  const rows = filter === "all" ? d.rows : d.rows.filter((r) => IN[filter].includes(r.submission.status));
  const selected = d.rows.find((r) => r.submission.id === selectedId) ?? null;
  const alerts = useApiMutation(sendNotDoneAlerts);

  const select = (id: string) => {
    setSelectedId(id);
    // On a phone the panel sits below the list: bring it into view.
    if (window.matchMedia("(max-width: 1023px)").matches) requestAnimationFrame(() => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const sendAlerts = () =>
    alerts.mutate([a.id], {
      onSuccess: (r) => toast(t("alertsDone", { sent: r.sent, queued: r.queued, summarised: r.summarised }), { tone: "success" }),
      onError: () => toast(t("failed"), { tone: "warning" }),
    });

  const tiles: { f: Filter; n: number; label: string; cls: string }[] = [
    { f: "checked", n: d.counts.checked, label: t("tChecked"), cls: "text-success" },
    { f: "look", n: d.counts.needsLook, label: t("tLook"), cls: "text-warning" },
    { f: "not", n: d.counts.notSubmitted, label: t("tNot"), cls: "text-navy" },
    { f: "excused", n: d.counts.excused, label: t("tExcused"), cls: "text-body" },
  ];

  return (
    <>
      <PageHeader
        back={back}
        title={a.title}
        intro={`${ts(a.subjectId)} · ${d.group.name} · ${t("due", { date: formatDate(a.dueAt), time: formatTime(a.dueAt) })}`}
        action={a.checkMode === "ai_auto" ? <Badge tone="brand" icon={Sparkles}>{t("aiOn")}</Badge> : <Badge tone="neutral" icon={UserRound}>{t("aiOff")}</Badge>}
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map((x) => (
          <button
            key={x.f}
            type="button"
            aria-pressed={filter === x.f}
            onClick={() => setFilter(filter === x.f ? "all" : x.f)}
            className="rounded-[var(--radius-lg)] border border-line bg-surface p-4 text-left shadow-card transition-colors hover:bg-brand-50 aria-pressed:border-brand-600 aria-pressed:ring-2 aria-pressed:ring-brand-600"
          >
            <span className={cn("block font-display text-3xl font-bold tabular-nums", x.cls)}>{x.n}</span>
            <span className="text-sm font-medium text-body">{x.label}</span>
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-[var(--radius-lg)] border border-line bg-surface p-4">
        <BellRing aria-hidden className="size-5 shrink-0 text-brand-700" />
        <p className="min-w-0 flex-1 text-body">{d.pastDue ? (d.alertsDue ? t("alertsReady", { n: d.alertsDue }) : t("alertsNone")) : t("alertsLater")}</p>
        <Button variant="secondary" size="compact" icon={<BellRing aria-hidden />} disabled={!d.pastDue || !d.alertsDue} loading={alerts.isPending} onClick={sendAlerts}>
          {t("sendAlerts")}
        </Button>
        <p className="w-full text-sm text-muted">{t("alertRules")}</p>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Card>
          <CardHeader
            title={t("students")}
            action={
              filter !== "all" && (
                <Button variant="link" size="compact" onClick={() => setFilter("all")}>
                  {t("showAll")}
                </Button>
              )
            }
          />
          {rows.length === 0 ? (
            <EmptyState title={t("noneHere")} className="py-6" />
          ) : (
            <ul className="divide-y divide-line">
              {rows.map((r) => (
                <li key={r.submission.id}>
                  <button
                    type="button"
                    aria-pressed={selectedId === r.submission.id}
                    onClick={() => select(r.submission.id)}
                    className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left hover:bg-brand-50 aria-pressed:bg-brand-50"
                  >
                    <span className="w-6 shrink-0 text-sm font-semibold tabular-nums text-body">{r.student.rollNo}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-ink">{r.student.name}</span>
                      {r.similarTo && <span className="block text-sm text-warning">{t("similarShort")}</span>}
                    </span>
                    {r.submission.result && <span className="text-sm font-semibold tabular-nums text-navy">{r.submission.result.marks}/{r.submission.result.max}</span>}
                    <StatusBadge status={r.submission.status} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div ref={detailRef} className="scroll-mt-20" aria-live="polite">
          {selected ? <Detail key={`${selected.submission.id}-${selected.submission.status}`} row={selected} d={d} /> : <EmptyState title={t("pickOne")} body={t("pickOneBody")} icon={<Eye aria-hidden />} />}
        </div>
      </div>
      <p className="sr-only">{tst("checked_ai")}</p>
    </>
  );
}

function Detail({ row, d }: { row: CheckRow; d: HomeworkCheck }) {
  const t = useTranslations("teacher.check");
  const sub = row.submission;
  const s = sub.status;
  return (
    <Card>
      <CardHeader title={row.student.name} description={t("roll", { n: row.student.rollNo })} action={<StatusBadge status={s} />} />
      <CardBody className="space-y-4">
        {s === "not_submitted" && <NotSubmitted row={row} />}
        {s === "excused" && <Excused row={row} />}
        {(s === "checking" || s === "submitted") && (
          <p className="flex items-center gap-2 text-body">
            <Loader2 aria-hidden className="size-5 animate-spin motion-reduce:animate-none" /> {t("checking")}
          </p>
        )}
        {(s === "needs_teacher" || s === "checked" || s === "late") && <Submitted row={row} d={d} />}
      </CardBody>
    </Card>
  );
}

function NotSubmitted({ row }: { row: CheckRow }) {
  const t = useTranslations("teacher.check");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const excuse = useApiMutation(excuseHomework);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return setError(t("reasonError"));
    excuse.mutate([row.submission.id, reason], { onSuccess: () => toast(t("excused"), { tone: "success" }), onError: () => setError(t("failed")) });
  };
  return (
    <>
      {row.submission.redoNote ? <p className="rounded-[var(--radius-md)] bg-info-bg p-3 text-ink">{t("redoAsked", { note: row.submission.redoNote })}</p> : <p className="text-body">{t("nothingYet")}</p>}
      <form onSubmit={submit} className="space-y-3">
        <fieldset>
          <legend className="mb-2 font-medium text-ink">{t("excuseTitle")}</legend>
          <div className="flex flex-wrap gap-2">
            {(["sick", "leave", "family"] as const).map((r) => (
              <Chip key={r} selected={reason === t(`reasons.${r}`)} onClick={() => setReason(t(`reasons.${r}`))}>
                {t(`reasons.${r}`)}
              </Chip>
            ))}
          </div>
        </fieldset>
        {error && (
          <p role="alert" className="font-medium text-danger">
            {error}
          </p>
        )}
        <Button type="submit" variant="secondary" loading={excuse.isPending}>
          {t("excuse")}
        </Button>
        <p className="text-sm text-muted">{row.submission.notDoneAlertSent ? t("excuseAfterAlert") : t("excuseNote")}</p>
      </form>
    </>
  );
}

function Excused({ row }: { row: CheckRow }) {
  const t = useTranslations("teacher.check");
  const undo = useApiMutation(reopenSubmission);
  return (
    <>
      <p className="text-ink">{t("excusedBecause", { reason: row.submission.excuseReason ?? "" })}</p>
      <Button variant="ghost" icon={<Undo2 aria-hidden />} loading={undo.isPending} onClick={() => undo.mutate([row.submission.id], { onSuccess: () => toast(t("undone"), { tone: "info" }) })}>
        {t("undo")}
      </Button>
    </>
  );
}

function Submitted({ row, d }: { row: CheckRow; d: HomeworkCheck }) {
  const t = useTranslations("teacher.check");
  const tf = useTranslations("teacher.flag");
  const sub = row.submission;
  const ai = sub.ai;
  const max = d.assignment.maxMarks;
  const done = sub.status === "checked" || sub.status === "late";
  const [activeQ, setActiveQ] = useState<number | null>(null);
  const [marks, setMarks] = useState(sub.result?.marks ?? (ai?.questions.length ? ai.total : 0));
  const [feedback, setFeedback] = useState(sub.result?.feedback ?? "");
  const [redo, setRedo] = useState(false);
  const [redoNote, setRedoNote] = useState("");
  const [compare, setCompare] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const accept = useApiMutation(acceptHomework);
  const askAgain = useApiMutation(askRedo);
  const reopen = useApiMutation(reopenSubmission);
  const aiMarks = ai?.questions.length ? ai.total : undefined;
  const other = row.similarTo ? d.rows.find((r) => r.submission.id === sub.possibleCopyOf) : undefined;

  const save = (useAi: boolean) => {
    const override = useAi ? undefined : { marks, feedback };
    accept.mutate([sub.id, override], {
      onSuccess: () => toast(t("saved", { name: row.student.name.split(" ")[0] }), { tone: "success" }),
      onError: () => setError(t("failed")),
    });
  };
  const sendRedo = () => {
    if (redoNote.trim().length < 3) return setError(t("redoError"));
    askAgain.mutate([sub.id, redoNote], { onSuccess: () => toast(t("redoSent"), { tone: "success" }), onError: () => setError(t("failed")) });
  };

  return (
    <>
      {done && (
        <div className="rounded-[var(--radius-md)] border border-success-border bg-success-bg p-3 text-ink">
          <p className="font-semibold">{sub.result?.source === "ai" ? t("doneAi") : t("doneTeacher")}</p>
          <p className="text-sm">{t("doneNote")}</p>
        </div>
      )}
      {!done && ai?.flagReason && <p className="rounded-[var(--radius-md)] bg-warning-bg p-3 text-ink">{tf(ai.flagReason)}</p>}
      {!done && !ai && <p className="rounded-[var(--radius-md)] bg-cream p-3 text-ink">{t("teacherOnly")}</p>}

      {row.similarTo && !done && (
        <div className="rounded-[var(--radius-md)] border border-warning-border bg-warning-bg p-3 text-ink">
          <p className="font-semibold">{t("similarTitle")}</p>
          <p className="text-sm">{t("similarBody", { name: row.similarTo })}</p>
          {other && other.submission.pages.length > 0 && (
            <Button variant="secondary" size="compact" className="mt-2" icon={<Columns2 aria-hidden />} onClick={() => setCompare(true)}>
              {t("compare")}
            </Button>
          )}
        </div>
      )}

      {sub.pages.length > 0 && <CopyViewer pages={sub.pages} studentName={row.student.name} activeQ={activeQ} onSelectQ={(q) => setActiveQ((c) => (c === q ? null : q))} />}

      {ai && ai.questions.length > 0 && (
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <h3 className="font-semibold text-navy">{t("aiSays", { marks: ai.total, max: ai.max })}</h3>
            <ConfidenceBadge value={ai.confidence} />
          </div>
          <div className="overflow-hidden rounded-[var(--radius-md)] border border-line">
            <QuestionMarksList results={ai.questions} activeQ={activeQ} onSelectQ={(q) => setActiveQ((c) => (c === q ? null : q))} />
          </div>
        </div>
      )}

      {done ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="font-display text-2xl font-bold text-navy tabular-nums">
            {sub.result?.marks} / {sub.result?.max}
          </p>
          <Button variant="ghost" icon={<Undo2 aria-hidden />} loading={reopen.isPending} onClick={() => reopen.mutate([sub.id], { onSuccess: () => toast(t("reopened"), { tone: "info" }) })}>
            {t("reopen")}
          </Button>
          {sub.result?.feedback && <p className="w-full rounded-[var(--radius-md)] bg-brand-50 p-3 text-body">“{sub.result.feedback}”</p>}
        </div>
      ) : (
        <div className="space-y-4 border-t border-line pt-4">
          {aiMarks !== undefined && (
            <Button block size="lg" icon={<Check aria-hidden />} loading={accept.isPending && !accept.variables?.[1]} onClick={() => save(true)}>
              {t("acceptAi", { marks: aiMarks, max })}
            </Button>
          )}
          <div className="rounded-[var(--radius-md)] border border-line p-4">
            <p className="mb-3 font-semibold text-navy">{aiMarks !== undefined ? t("myMarks") : t("enterMarks")}</p>
            <Stepper value={marks} onChange={(v) => { setMarks(v); setError(null); }} max={max} label={t("marksLabel", { max })} />
            <Field label={t("feedback")} hint={t("feedbackHint")} className="mt-3">
              <Textarea value={feedback} onChange={(e) => { setFeedback(e.target.value); setError(null); }} maxLength={300} rows={2} />
            </Field>
            <Button className="mt-3" variant="secondary" icon={<Check aria-hidden />} loading={accept.isPending && !!accept.variables?.[1]} onClick={() => save(false)}>
              {t("saveMine")}
            </Button>
          </div>
          {redo ? (
            <div className="space-y-2 rounded-[var(--radius-md)] border border-line p-4">
              <Field label={t("redoLabel")} hint={t("redoHint")}>
                <Textarea value={redoNote} onChange={(e) => setRedoNote(e.target.value)} maxLength={200} rows={2} />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" icon={<RefreshCw aria-hidden />} loading={askAgain.isPending} onClick={sendRedo}>
                  {t("redoSend")}
                </Button>
                <Button variant="ghost" onClick={() => setRedo(false)}>
                  {t("cancel")}
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="ghost" icon={<RefreshCw aria-hidden />} onClick={() => setRedo(true)}>
              {t("askRedo")}
            </Button>
          )}
          {error && (
            <p role="alert" className="font-medium text-danger">
              {error}
            </p>
          )}
        </div>
      )}

      {other && (
        <Modal open={compare} onOpenChange={setCompare} title={t("compareTitle")} description={t("compareBody")} className="max-w-4xl">
          <div className="grid gap-4 sm:grid-cols-2">
            {[row, other].map((r) => (
              <figure key={r.submission.id}>
                <figcaption className="mb-2 font-semibold text-navy">{r.student.name}</figcaption>
                <SheetImage page={r.submission.pages[0]} showAnnotations={false} title={t("sheetOf", { name: r.student.name })} className="rounded-[var(--radius-md)] border border-line" />
              </figure>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}
