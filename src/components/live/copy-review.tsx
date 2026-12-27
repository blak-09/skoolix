"use client";

import { ChevronDown, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { StatusBadge, type StatusKey } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/field";
import { Stepper } from "@/components/ui/stepper";
import { toast } from "@/components/ui/toast";
import { excuseHomework, reopenTestCopy, saveHomeworkMarks, saveTestMarks } from "@/app/(live)/live/actions";
import type { CopyView, KeyLine } from "@/server/data/checking";
import { CopyUpload } from "./copy-upload";

export function badgeFor(kind: "homework" | "test", c: Pick<CopyView, "status" | "checkedByKind">): StatusKey {
  if (kind === "homework") {
    if (c.status === "checked") return c.checkedByKind === "ai" ? "checked_ai" : "checked";
    return (["not_submitted", "submitted", "checking", "needs_teacher", "excused", "late"] as const).find((s) => s === c.status) ?? "pending";
  }
  return ({ uploaded: "checking", checking: "checking", suggested: "ai_done", needs_teacher: "in_review", approved: "approved", published: "published" } as Record<string, StatusKey>)[c.status] ?? "pending";
}

/**
 * One student's copy for the teacher: status, why it needs a look, the photos, the AI's
 * suggestion (teacher only), and marks to change with + and −. Saving is audited.
 */
export function CopyCard({ kind, workId, copy, keyLines, path, open: startOpen = false }: { kind: "homework" | "test"; workId: string; copy: CopyView; keyLines: KeyLine[]; path: string; open?: boolean }) {
  const t = useTranslations("live.review");
  const router = useRouter();
  const [open, setOpen] = useState(startOpen);
  const [pending, start] = useTransition();
  const base = copy.review?.marks ?? copy.ai?.questions.map((q) => ({ no: q.no, marks: q.marks, max: q.max })) ?? keyLines.map((k) => ({ no: k.no, marks: 0, max: k.marks }));
  const [marks, setMarks] = useState(base);
  const [feedback, setFeedback] = useState(copy.review?.feedback ?? copy.ai?.feedback ?? "");
  const total = marks.reduce((n, m) => n + m.marks, 0);
  const max = marks.reduce((n, m) => n + m.max, 0);
  const handedIn = copy.id !== null && copy.files.length > 0;
  const locked = kind === "test" && copy.status === "published";
  const checking = ["checking","submitted","uploaded"].includes(copy.status);
  // Reasons matter only while the copy waits for the teacher.
  const flags = copy.status === "needs_teacher" ? copy.flags.filter((f) => f !== "auto_off") : [];

  function save() {
    start(async () => {
      const out = kind === "homework" ? await saveHomeworkMarks(copy.id!, marks, feedback, path) : await saveTestMarks(copy.id!, marks, feedback, path);
      if (!out.ok) return void toast(t("saveFailed"), { tone: "warning" });
      toast(t("saved"), { tone: "success" });
      setOpen(false);
      router.refresh();
    });
  }
  function run(fn: () => Promise<{ ok: boolean }>) {
    start(async () => {
      const out = await fn();
      toast(out.ok ? t("done") : t("saveFailed"), { tone: out.ok ? "success" : "warning" });
      if (out.ok) router.refresh();
    });
  }

  return (
    <li className="rounded-[var(--radius-lg)] border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 p-3">
        <div className="min-w-0 flex-1">
          <p className="text-lg font-semibold text-navy">
            {copy.rollNo && <span className="mr-2 text-muted">{copy.rollNo}.</span>}
            {copy.studentName}
          </p>
          {flags.length > 0 && <p className="text-base text-warning">{flags.map((f) => t(`flag_${f}`)).join(" · ")}</p>}
        </div>
        {copy.review && <p className="text-lg font-semibold tabular-nums text-navy">{t("score", { n: copy.review.total, of: max })}</p>}
        <StatusBadge status={badgeFor(kind, copy)} />
        {handedIn && (
          <Button type="button" variant="ghost" size="compact" aria-expanded={open} onClick={() => setOpen((o) => !o)} icon={<ChevronDown className={open ? "rotate-180" : ""} />}>
            {open ? t("close") : t("open")}
          </Button>
        )}
      </div>

      {!handedIn && copy.status !== "excused" && (
        <div className="flex flex-wrap gap-2 border-t border-line p-3">
          <CopyUpload kind={kind} workId={workId} studentId={copy.studentId} label={t("uploadFor")} variant="secondary" />
          {kind === "homework" && (
            <Button type="button" variant="ghost" disabled={pending} onClick={() => run(() => excuseHomework(workId, copy.studentId))}>
              {t("excuse")}
            </Button>
          )}
        </div>
      )}

      {open && handedIn && (
        <div className="grid gap-4 border-t border-line p-3">
          <div className="flex snap-x gap-2 overflow-x-auto" role="region" aria-label={t("pages")} tabIndex={0}>
            {copy.files.map((f, i) => (
              <a key={f} href={`/api/copies/file/${f}`} target="_blank" rel="noopener" className="shrink-0 snap-start">
                {/* eslint-disable-next-line @next/next/no-img-element -- private photo from our own route, never optimised or cached */}
                <img src={`/api/copies/file/${f}`} alt={t("pageN", { n: i + 1 })} className="h-64 w-auto rounded-[var(--radius-md)] border border-line bg-paper" loading="lazy" />
              </a>
            ))}
          </div>

          {copy.ai && (
            <p className="flex items-center gap-2 text-base text-muted">
              <Sparkles className="size-4" aria-hidden /> {t("aiSuggested", { n: copy.ai.total, of: copy.ai.max })}
            </p>
          )}

          <ol className="grid gap-2">
            {marks.map((m, i) => {
              const q = copy.ai?.questions.find((x) => x.no === m.no);
              const k = keyLines.find((x) => x.no === m.no);
              return (
                <li key={m.no} className="grid gap-1 rounded-[var(--radius-md)] bg-paper p-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-base font-semibold text-navy">
                      {t("q", { no: m.no })} {k && <span className="font-normal text-muted">· {t("keySays", { a: k.answer })}</span>}
                    </p>
                    <Stepper value={m.marks} max={m.max} step={0.5} label={t("marksFor", { no: m.no })} onChange={(v) => !locked && !checking && setMarks((ms) => ms.map((x, j) => (j === i ? { ...x, marks: v } : x)))} />
                  </div>
                  {q && (
                    <p className="text-base text-body">
                      {t("wrote", { w: q.studentWrote || "—" })} · <span className={q.confidence < 0.85 ? "font-semibold text-warning" : ""}>{q.reason}</span>
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
          <p className="text-lg font-semibold text-navy" aria-live="polite">{t("score", { n: total, of: max })}</p>
          <Field label={t("feedback")} hint={t("feedbackHint")}>
            <Textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} maxLength={1000} rows={2} disabled={locked || checking} />
          </Field>
          {locked ? (
            <Button type="button" variant="secondary" disabled={pending} onClick={() => run(() => reopenTestCopy(copy.id!, workId))}>
              {t("reopen")}
            </Button>
          ) : (
            <Button type="button" variant="primary" size="lg" disabled={checking} loading={pending} onClick={save}>
              {kind === "homework" ? t("saveHw") : t("approveOne")}
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
