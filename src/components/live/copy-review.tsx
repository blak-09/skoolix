"use client";

import { ChevronDown, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { StatusBadge, type StatusKey } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/field";
import { Stepper } from "@/components/ui/stepper";
import { toast } from "@/components/ui/toast";
import { excuseHomework, reopenTestCopy, saveHomeworkMarks, saveTestMarks } from "@/app/(live)/live/actions";
import type { CopyView, KeyLine } from "@/server/data/checking";
import { CopyUpload } from "./copy-upload";
import { deviceDraft } from "@/lib/ai/device";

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
export function CopyCard({ previous, next, kind, workId, copy, keyLines, path, allowDevice, open: startOpen = false }: { previous?:string; next?:string; kind: "homework" | "test"; workId: string; copy: CopyView; keyLines: KeyLine[]; path: string; allowDevice: boolean; open?: boolean }) {
  const t = useTranslations("live.review");
  const router = useRouter();
  const [open, setOpen] = useState(startOpen);
  const [pending, start] = useTransition();
  const [draft, setDraft] = useState<CopyView["ai"]>(null);
  const [applied, setApplied] = useState(false);
  const [working, setWorking] = useState(false);
  const [notice, setNotice] = useState("");
  const [consent, setConsent] = useState(false);
  const [zoom,setZoom]=useState(100);
  const [page,setPage]=useState(0);
  const [comments,setComments]=useState<Record<string,string>>({});
  const [corrections,setCorrections]=useState<Record<string,string>>({});
  const suggestion = draft ?? copy.ai;
  const task = useRef<AbortController | null>(null);
  useEffect(() => () => task.current?.abort(), []);
  async function checkHere() {
    if (task.current) return;
    const controller = new AbortController();
    task.current = controller;
    setWorking(true);
    setNotice("");
    try {
      const result = await deviceDraft(kind, keyLines, copy.files, controller.signal);
      if (result) setDraft(result);
      else setNotice(t("deviceUnavailable"));
    } catch {
      setNotice(controller.signal.aborted ? "Check cancelled. Your marks are unchanged." : t("deviceFailed"));
    } finally {
      task.current = null;
      setWorking(false);
    }
  }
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

  const finalFeedback=[feedback,...marks.map(m=>{
    const parts=[corrections["q:"+m.no]?.trim() && "Answer read as "+corrections["q:"+m.no].trim(),comments["q:"+m.no]?.trim()].filter(Boolean);
    return parts.length?"Q"+m.no+" · "+parts.join(" · "):"";
  })].filter(Boolean).join("\n");
  function save() {
    start(async () => {
      const out = kind === "homework" ? await saveHomeworkMarks(copy.id!, marks, finalFeedback, path) : await saveTestMarks(copy.id!, marks, finalFeedback, path);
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
    <li id={"copy-"+copy.studentId} className="min-w-0 scroll-mt-24 rounded-[var(--radius-lg)] border border-line bg-surface">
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
          <CopyUpload student={[copy.rollNo,copy.studentName].filter(Boolean).join(" · ")} kind={kind} workId={workId} studentId={copy.studentId} label={t("uploadFor")} variant="secondary" />
          {kind === "homework" && (
            <Button type="button" variant="ghost" disabled={pending} onClick={() => run(() => excuseHomework(workId, copy.studentId))}>
              {t("excuse")}
            </Button>
          )}
        </div>
      )}

      {open && handedIn && (
        <div className="grid min-w-0 items-start gap-4 border-t border-line p-3 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <div className="min-w-0 rounded-xl bg-slate-100 p-2 lg:sticky lg:top-20">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 text-sm font-semibold">
              <button type="button" disabled={!page} className="min-h-11 disabled:opacity-40" onClick={()=>setPage(page-1)}>Previous page</button>
              <span>{page+1} / {copy.files.length}</span>
              <button type="button" disabled={page>=copy.files.length-1} className="min-h-11 disabled:opacity-40" onClick={()=>setPage(page+1)}>Next page</button>
              <label>Zoom <select className="rounded-lg bg-white p-2" value={zoom} onChange={e=>setZoom(Number(e.target.value))}>{[75,100,125,150,200,300].map(v=><option key={v} value={v}>{v}%</option>)}</select></label>
            </div>
            <div key={page} className="max-h-[58vh] overflow-auto rounded-lg" role="region" aria-label={t("pages")} tabIndex={0}>
              {/* eslint-disable-next-line @next/next/no-img-element -- authenticated private page */}
              <img src={"/api/copies/file/"+copy.files[page]} alt={t("pageN",{n:page+1})} className="mx-auto h-auto max-w-none" style={{width:zoom+"%"}}/>
            </div>
            <div className="flex flex-wrap gap-4 px-2 pt-2">{copy.files.map((file,i)=>
              <a key={file} href={"/api/copies/file/"+file} target="_blank" rel="noopener" className="text-sm font-semibold underline">Open page {i+1}</a>)}</div>
          </div>
          <div className="grid min-w-0 gap-4">
            <div className="flex flex-wrap justify-between gap-2 font-semibold text-indigo-700">{previous&&<a className="underline" href={"#copy-"+previous}>Previous student</a>}{next&&<a className="underline" href={"#copy-"+next}>Next student</a>}</div>
          {allowDevice && !copy.review && !copy.flags.includes("teacher_only") && !locked && !checking && !draft && (
            <div className="grid gap-2 rounded-lg bg-info-bg p-3">
              <strong>{kind === "homework" ? "Homework · Practice feedback" : "Exam · Marking scheme"}</strong>
              <p>{t("deviceHint")}</p>
              <Button type="button" variant="secondary" disabled={pending} loading={working} onClick={checkHere}>{t("deviceCheck")}</Button>
              {working && <button type="button" className="min-h-11 underline" onClick={() => task.current?.abort()}>Cancel check</button>}
              {notice && <p role="status">{notice}</p>}
            </div>
          )}
          {suggestion && (
            <p className="flex items-center gap-2 text-base text-muted">
              <Sparkles className="size-4" aria-hidden /> {t("aiSuggested", { n: suggestion.total, of: suggestion.max })}
            </p>
          )}
          {draft && (
            <div role="status" className="grid gap-2">
              <strong>{kind === "homework" ? "Homework feedback draft" : "Exam marks draft"}</strong>
              <p>{draft.feedback}</p>
              {applied && <p>Draft applied. Verify each mark before approving.</p>}
              {draft.flags.length ? <p className="text-warning">{draft.flags.map(f => t(`flag_${f}`)).join(" · ")} · {t("manual")}</p> :
                <Button type="button" variant="secondary" disabled={applied || pending} onClick={() => {
                  setApplied(true);
                  setMarks(draft.questions.map(({ no, marks, max }) => ({ no, marks, max })));
                  setFeedback(draft.feedback);
                }}>{t("useDraft")}</Button>}
              {!applied && <Button type="button" variant="ghost" onClick={() => setDraft(null)}>Discard draft and mark manually</Button>}
            </div>
          )}

          <ol className="grid gap-2">
            {marks.map((m, i) => {
              const q = suggestion?.questions.find((x) => x.no === m.no);
              const k = keyLines.find((x) => x.no === m.no);
              return (
                <li key={m.no} className="grid gap-1 rounded-[var(--radius-md)] bg-paper p-2">
                  {k?.topic && <p className="text-sm font-semibold text-indigo-700">{k.topic} · {k.difficulty}</p>}
                  {k?.question && <p>{k.question}</p>}
                  {kind === "test" && k?.rubric && <p className="text-sm text-muted">Marking criteria · {k.rubric}</p>}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-base font-semibold text-navy">
                      {t("q", { no: m.no })} {k && <span className="font-normal text-muted">· {t("keySays", { a: k.answer })}</span>}
                    </p>
                    <Stepper value={m.marks} max={m.max} step={0.5} label={t("marksFor", { no: m.no })} onChange={(v) => !locked && !checking && setMarks((ms) => ms.map((x, j) => (j === i ? { ...x, marks: v } : x)))} />
                  </div>
                  {q && (
                    <p className="text-base text-body">
                      {t("wrote", { w: q.studentWrote || "—" })} · {t(`verdict_${q.verdict}`)} · {q.marks} / {q.max} · <span className={q.confidence < 0.85 ? "font-semibold text-warning" : ""}>{q.reason}</span>
                    </p>
                  )}
                  {q && <p className={q.confidence<0.85?"text-amber-800":"text-muted"}>Model confidence {Math.round(q.confidence*100)}% {q.confidence<0.85 && " · Review required"}</p>}
                  {!locked && !checking && <details><summary className="cursor-pointer py-2 text-sm font-semibold text-indigo-700">Add question feedback</summary>
                    {q && <label>Corrected reading<input className="block w-full rounded-lg border border-line bg-white p-2" maxLength={250} value={corrections["q:"+m.no]??""} onChange={e=>setCorrections({...corrections,["q:"+m.no]:e.target.value})}/></label>}
                    <label>Comment for Q{m.no}<input className="block w-full rounded-lg border border-line bg-white p-2" maxLength={350} value={comments["q:"+m.no]??""} onChange={e=>setComments({...comments,["q:"+m.no]:e.target.value})}/></label>
                    <small>Included in feedback when approved.</small>
                  </details>}
                </li>
              );
            })}
          </ol>
          <p className="text-lg font-semibold text-navy" aria-live="polite">{t("score", { n: total, of: max })}</p>
          <Field label={t("feedback")} hint={t("feedbackHint")}>
            <Textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} maxLength={1000} rows={2} disabled={locked || checking} />
          </Field>
          {finalFeedback.length>1000 && <p role="alert">Shorten combined feedback to 1,000 characters before approval.</p>}
          {locked ? (
            <Button type="button" variant="secondary" disabled={pending} onClick={() => run(() => reopenTestCopy(copy.id!, workId))}>
              {t("reopen")}
            </Button>
          ) : (
            <Button type="button" variant="primary" size="lg" disabled={finalFeedback.length>1000 || checking || working || (!!draft && !applied)} loading={pending} onClick={save}>
              {kind === "homework" ? t("saveHw") : t("approveOne")}
            </Button>
          )}
          {copy.review?.source === "teacher" && (locked || (kind === "homework" && copy.status === "checked")) && (
            <section className="grid gap-2 rounded-lg bg-paper p-3">
              <strong>WhatsApp</strong>
              <p>{t("notification")}</p>
              <label><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> {t("consent")}</label>
              {consent && <a className="font-semibold underline" target="_blank" rel="noopener noreferrer" href={"https://wa.me/?text=" + encodeURIComponent(t("notification"))}>{t("share")}</a>}
            </section>
          )}
          </div>
        </div>
      )}
    </li>
  );
}
