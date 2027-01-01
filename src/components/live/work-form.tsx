"use client";

import { Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { createTest, postHomework } from "@/app/(live)/live/actions";
import type { TeachOption } from "@/server/data/checking";
import { ActionForm } from "./action-form";

import { norm } from "@/lib/ai/schema";

let nextId = 1;

function addRow(rows: Row[]) {
  const used = new Set(rows.map(item => norm(item.no)));
  let number = 1;
  while (used.has(String(number))) number++;
  return [...rows, row(number)];
}

type Row = { id: number; no: string; answer: string; marks: string };
const row = (no: number): Row => ({ id: nextId++, no: String(no), answer: "", marks: "1" });

/**
 * The teacher supplies the answer key once for manual marking or private device review.
 */
export function WorkForm({ kind, options, today }: { kind: "homework" | "test"; options: TeachOption[]; today: string }) {
  const t = useTranslations("live.form");
  const [rows, setRows] = useState<Row[]>(() => [row(1), row(2), row(3)]);
  const set = (id: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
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
          <fieldset className="grid gap-3 rounded-[var(--radius-md)] border border-line p-3">
            <legend className="px-1 text-lg font-semibold text-navy">{t("key")}</legend>
            <p className="text-base text-muted">{t("keyHint")}</p>
            {rows.map((r, i) => (
              <div key={r.id} className="grid grid-cols-[3rem_minmax(0,1fr)_3.5rem_auto] items-end gap-2 border-t border-line pt-3 sm:grid-cols-[4.5rem_1fr_4.5rem_auto]">
                <div className="col-span-full">
                  <Field label={"Question " + (i+1) + " (optional)"} mark={false}>
                    <Input name="keyQuestion" maxLength={300} placeholder="Enter the question as printed" />
                  </Field>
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
                    <Input name="keyRubric" maxLength={500} placeholder="Example: 1 mark for method, 1 for the answer" />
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
