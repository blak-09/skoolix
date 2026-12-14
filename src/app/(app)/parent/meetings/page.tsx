"use client";

import { CalendarClock, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { ChildScope, firstName } from "@/components/parent/child-scope";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState, LoadingCard } from "@/components/ui/feedback";
import { Field, Textarea } from "@/components/ui/field";
import { QueryView } from "@/components/ui/query-view";
import { toast } from "@/components/ui/toast";
import { requestMeeting, type ChildSummary, type ParentMeetings } from "@/lib/api";
import { useApiMutation, useParentMeetings } from "@/lib/api/hooks";
import { formatDate } from "@/lib/format";

const ABOUT = ["marks", "homework", "behaviour", "other"] as const;
const SLOTS = ["weekdayMorning", "weekdayAfter", "saturday"] as const;

export default function ParentMeetingsPage() {
  const t = useTranslations("parent.meet");
  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      <ChildScope>{(child) => <MeetingsBody child={child} />}</ChildScope>
    </>
  );
}

function MeetingsBody({ child }: { child: ChildSummary }) {
  const t = useTranslations("parent.meet");
  const q = useParentMeetings(child.student.id);
  return (
    <QueryView query={q} isEmpty={(d) => d.teachers.length === 0} empty={{ title: t("noTeachers") }} loading={<div className="grid gap-4 lg:grid-cols-2"><LoadingCard lines={6} /><LoadingCard lines={4} /></div>}>
      {(d) => (
        <div className="grid gap-5 lg:grid-cols-2">
          <RequestForm key={child.student.id} child={child} data={d} />
          <Card>
            <CardHeader title={t("yours")} />
            <CardBody>
              {d.meetings.length === 0 ? (
                <EmptyState title={t("noneYet")} icon={<CalendarClock aria-hidden />} className="py-6" />
              ) : (
                <ul className="space-y-3">
                  {d.meetings.map((m) => (
                    <li key={m.id} className="rounded-[var(--radius-md)] border border-line p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p className="font-semibold text-navy">{m.teacher}</p>
                        <StatusBadge status={m.status} />
                      </div>
                      <p className="mt-1 text-ink">{m.reason}</p>
                      <p className="mt-1 text-sm text-muted">
                        {m.preferredSlot} · {t("asked", { date: formatDate(m.createdAt) })}
                      </p>
                      {m.reply && <p className="mt-2 rounded-[var(--radius-md)] bg-brand-50 p-3 text-body">“{m.reply}”</p>}
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>
      )}
    </QueryView>
  );
}

function RequestForm({ child, data }: { child: ChildSummary; data: ParentMeetings }) {
  const t = useTranslations("parent.meet");
  const ts = useTranslations("subjects");
  const [teacher, setTeacher] = useState(data.teachers[0].id);
  const [about, setAbout] = useState<(typeof ABOUT)[number]>("marks");
  const [slot, setSlot] = useState<(typeof SLOTS)[number]>("saturday");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const send = useApiMutation(requestMeeting);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (about === "other" && note.trim().length < 3) return setError(t("noteError"));
    setError(null);
    const reason = [t(`about.${about}`), note.trim()].filter(Boolean).join(": ").slice(0, 300);
    send.mutate([child.student.id, teacher, reason, t(`slots.${slot}`)], {
      onSuccess: () => {
        setNote("");
        toast(t("sent", { name: data.teachers.find((x) => x.id === teacher)!.name }), { tone: "success" });
      },
      onError: () => setError(t("failed")),
    });
  };
  return (
    <Card>
      <CardHeader title={t("newTitle")} description={t("newIntro", { child: firstName(child.student.name) })} />
      <CardBody>
        <form onSubmit={submit} className="space-y-5">
          <fieldset>
            <legend className="font-medium text-ink">{t("teacher")}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {data.teachers.map((x) => (
                <Chip key={x.id} selected={teacher === x.id} onClick={() => setTeacher(x.id)}>
                  {x.name}
                  <span className="font-normal">· {x.isClassTeacher ? t("classTeacher") : x.subjects.map((s) => ts(s)).join(", ")}</span>
                </Chip>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="font-medium text-ink">{t("aboutLabel")}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {ABOUT.map((a) => (
                <Chip key={a} selected={about === a} onClick={() => setAbout(a)}>
                  {t(`about.${a}`)}
                </Chip>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="font-medium text-ink">{t("time")}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {SLOTS.map((s) => (
                <Chip key={s} selected={slot === s} onClick={() => setSlot(s)}>
                  {t(`slots.${s}`)}
                </Chip>
              ))}
            </div>
          </fieldset>
          <Field label={t("note")} hint={t("noteHint")} error={error ?? undefined}>
            <Textarea rows={3} maxLength={240} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <Button type="submit" size="lg" block loading={send.isPending} icon={<Send aria-hidden />}>
            {t("send")}
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
