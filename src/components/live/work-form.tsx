"use client";

import { Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { createTest, postHomework } from "@/app/(live)/live/actions";
import type { TeachOption } from "@/server/data/checking";
import { ActionForm } from "./action-form";

import {draftQuestions,deviceReadiness} from "@/lib/ai/device";
import {pdfPages} from "@/lib/pdf-pages";
import {shrinkPhoto,LIVE_ACCEPT} from "@/lib/ai/shrink";
import { norm } from "@/lib/ai/schema";

let nextId = 1;

function addRow(rows: Row[]) {
  const used = new Set(rows.map(item => norm(item.no)));
  let number = 1;
  while (used.has(String(number))) number++;
  return [...rows, row(number)];
}

type Row = { question?:string; rubric?:string; id: number; no: string; answer: string; marks: string };
const row = (no: number): Row => ({ id: nextId++, no: String(no), answer: "", marks: "1" });

/**
 * The teacher supplies the answer key once for manual marking or private device review.
 */
export function WorkForm({ kind, options, today }: { kind: "homework" | "test"; options: TeachOption[]; today: string }) {
  const t = useTranslations("live.form");
  const [rows, setRows] = useState<Row[]>(() => [row(1), row(2), row(3)]);
  const set = (id: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const [topic,setTopic]=useState("");
  const [paper,setPaper]=useState<File|null>(null);
  const [busy,working]=useState(false);
  const [notice,report]=useState("");
  const [generated,flag]=useState(false);
  const [proposal,preview]=useState<NonNullable<Awaited<ReturnType<typeof draftQuestions>>>>([]);
  async function suggest(){
    report("");working(true);preview([]);
    try{
      if(await deviceReadiness()!=="available")return report("On-device AI is unavailable. Enter questions manually. No download started.");
      if(paper && paper.size>4194304)return report("Choose a file under 4 MiB.");
      const pages=paper?(paper.type==="application/pdf"?await pdfPages(paper):[await shrinkPhoto(paper)]):[];
      const result=await draftQuestions(kind,topic,pages);
      if(!result)return report("On-device AI is unavailable.");
      preview(result);
    }catch{report("Unable to create a reliable draft. Enter questions manually.");}
    finally{working(false);}
  }
  const total = rows.reduce((n, r) => n + (Number(r.marks) || 0), 0);

  if (options.length === 0) return <p className="rounded-[var(--radius-md)] bg-warning-bg p-4 text-base text-ink">{t("noGroups")}</p>;

  return (
    <ActionForm action={kind === "homework" ? postHomework : createTest} submit={kind === "homework" ? t("postHomework") : t("createTest")}>
      {() => (
        <>
          <Field label={t("classSubject")} required>
            <Select name="pair" required defaultValue={`${options[0].groupId}:${options[0].subjectId}`}>
              {options.map((o) => (
                <option key={`${o.groupId}:${o.subjectId}`} value={`${o.groupId}:${o.subjectId}`}>
                  {o.groupName} · {o.subjectName}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("title")} hint={kind === "homework" ? t("titleHintHw") : t("titleHintTest")} required>
            <Input name="title" required maxLength={120} />
          </Field>
          <Field label="Chapter or textbook reference" mark={false}>
            <Input name="chapter" maxLength={100} placeholder="Chapter 4 · Fractions"/>
          </Field>
          {kind==="homework" ? <Field label="Instructions for the student" mark={false}>
            <textarea className="min-h-24 w-full rounded-xl border border-line p-3" name="instructions" maxLength={2000} placeholder="Include exercise numbers and steps to show. Keep the answer key private."/>
          </Field> : <div className="grid grid-cols-2 gap-3">
            <Field label="Exam type"><Select name="examType">{["Weekly","Monthly","Term","Final","Practice"].map(x=><option key={x}>{x}</option>)}</Select></Field>
            <Field label="Duration (minutes)" mark={false}><Input type="number" name="duration" min={1} max={720}/></Field>
          </div>}
          <div className="grid grid-cols-2 gap-3">
            <Field label={kind === "homework" ? t("dueDate") : t("testDate")} required>
              <Input name="date" type="date" required defaultValue={today} />
            </Field>
            {kind === "homework" && (
              <Field label={t("dueTime")} required>
                <Input name="time" type="time" required defaultValue="20:00" />
              </Field>
            )}
          </div>
          {kind === "homework" && (
            <Field label={t("checkMode")} hint={t("checkModeHint")} required>
              <Select name="checkMode" defaultValue="teacher_only">
                <option value="ai_auto">{t("modeAi")}</option>
                <option value="teacher_only">{t("modeTeacher")}</option>
              </Select>
            </Field>
          )}

          <aside className="rounded-xl bg-info-bg p-4 text-ink">
            <strong>{kind === "homework" ? "Homework · Practice feedback" : "Exam · Marking scheme"}</strong>
            <p>{kind === "homework"
              ? "Review each answer and give a next step. Your approval releases the feedback to the family."
              : "Add marking criteria for partial credit. Review and approve each paper, then publish results separately."}</p>
          </aside>
          <details className="rounded-xl border border-indigo-200 bg-indigo-50 p-4">
            <summary className="cursor-pointer font-semibold">Draft questions and answers on this device</summary>
            <p className="my-2 text-sm">Enter a level and topic, or add a question paper with optional solutions. Use teaching material only. Check the draft against the original before posting.</p>
            <label>Level and topic<Input maxLength={200} value={topic} onChange={e=>{setTopic(e.target.value);preview([]);}} placeholder="Class 6 · Equivalent fractions"/></label>
            <label>Optional teacher paper (PDF or photo)<input className="my-3 block max-w-full" type="file" accept={LIVE_ACCEPT+",application/pdf"} onChange={e=>{setPaper(e.target.files?.[0]??null);preview([]);}}/></label>
            <Button type="button" loading={busy} disabled={!topic.trim()||busy} onClick={suggest}>Generate draft</Button>
            {notice&&<p role="status">{notice}</p>}
            {!!proposal.length&&<div className="mt-3 grid gap-2">{proposal.map((p,i)=><p key={i}>{i+1}. {p.question} · {p.answer} · {p.marks} marks</p>)}
              <Button type="button" onClick={()=>{
                setRows(proposal.map((p,i)=>({...row(i+1),...p,marks:String(p.marks)})));
                flag(true);preview([]);
              }}>Replace current questions with this draft</Button>
            </div>}
          </details>
          {generated&&<label key={rows[0]?.id}><input type="hidden" name="generatedKey" value="yes"/><input type="checkbox" required name="confirmKey" value="yes"/> I checked each generated question, answer and mark.</label>}
          <fieldset className="grid gap-3 rounded-[var(--radius-md)] border border-line p-3">
            <legend className="px-1 text-lg font-semibold text-navy">{t("key")}</legend>
            <p className="text-base text-muted">{t("keyHint")}</p>
            {rows.map((r, i) => (
              <div key={r.id} className="grid grid-cols-[3rem_minmax(0,1fr)_3.5rem_auto] items-end gap-2 border-t border-line pt-3 sm:grid-cols-[4.5rem_1fr_4.5rem_auto]">
                <div className="col-span-full">
                  <Field label={"Question " + (i+1) + " (optional)"} mark={false}>
                    <Input name="keyQuestion" defaultValue={r.question} maxLength={300} placeholder="Enter the question as printed" />
                  </Field>
                </div>
                <div className="col-span-full grid gap-2 sm:grid-cols-2">
                  <Field label="Topic" mark={false}><Input name="topic" maxLength={100}/></Field>
                  <Field label="Difficulty"><Select name="difficulty" defaultValue="Standard"><option>Basic</option><option>Standard</option><option>Advanced</option></Select></Field>
                </div>
                <Field label={t("qNo")} mark={false}>
                  <Input name="keyNo" value={r.no} onChange={(e) => set(r.id, { no: e.target.value })} maxLength={8} required />
                </Field>
                <Field label={t("answer")} mark={false}>
                  <Input name="keyAnswer" value={r.answer} onChange={(e) => set(r.id, { answer: e.target.value })} maxLength={500} required />
                </Field>
                <Field label={t("marks")} mark={false}>
                  <Input name="keyMarks" value={r.marks} onChange={(e) => set(r.id, { marks: e.target.value })} inputMode="decimal" required />
                </Field>
                <IconButton type="button" variant="ghost" label={t("removeRow", { n: i + 1 })} disabled={rows.length === 1} onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))}>
                  <Trash2 />
                </IconButton>
                {kind === "test" && <div className="col-span-full">
                  <Field label={"Marking criteria for question " + (i+1) + " (optional)"} mark={false}>
                    <Input name="keyRubric" defaultValue={r.rubric} maxLength={500} placeholder="Example: 1 mark for method, 1 for the answer" />
                  </Field>
                </div>}
              </div>
            ))}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button type="button" variant="secondary" icon={<Plus />} disabled={rows.length >= 40} onClick={() => setRows(addRow)}>
                {t("addRow")}
              </Button>
              <p className="text-base font-semibold text-navy" aria-live="polite">{t("total", { n: total })}</p>
            </div>
          </fieldset>
        </>
      )}
    </ActionForm>
  );
}
