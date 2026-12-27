"use client";

import { ArrowLeft, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { GroupPicker } from "@/components/teacher/group-picker";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { Modal } from "@/components/ui/dialog";
import { LoadingCard } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/field";
import { QueryView } from "@/components/ui/query-view";
import { Stepper } from "@/components/ui/stepper";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { publishManualMarks, type MyClass, type SubjectId } from "@/lib/api";
import { today } from "@/lib/api/access";
import { useApiMutation, useMyClasses, useRoster } from "@/lib/api/hooks";

/** Marks typed by hand (a class test with no photos). Parents see them only after "Publish". */
export default function MarksEntryPage() {
  const t = useTranslations("teacher.marks");
  const classes = useMyClasses();
  const back = (
    <Link href="/teacher/tests" className={buttonVariants({ variant: "ghost", size: "compact", className: "-ml-3" })}>
      <ArrowLeft aria-hidden /> {t("back")}
    </Link>
  );
  return (
    <>
      <PageHeader back={back} title={t("title")} intro={t("intro")} />
      <QueryView query={classes} isEmpty={(cs) => !cs.some((c) => c.subjects.length)} empty={{ title: t("noSubjects") }} loading={<LoadingCard lines={10} />}>
        {(cs) => <Entry classes={cs.filter((c) => c.subjects.length)} />}
      </QueryView>
    </>
  );
}

function Entry({ classes }: { classes: MyClass[] }) {
  const t = useTranslations("teacher.marks");
  const ts = useTranslations("subjects");
  const router = useRouter();
  const [groupId, setGroupId] = useState(classes[0].group.id);
  const cls = classes.find((c) => c.group.id === groupId)!;
  const [subject, setSubject] = useState<SubjectId>(cls.subjects[0]);
  const [title, setTitle] = useState("");
  const [max, setMax] = useState(10);
  const [marks, setMarks] = useState<Record<string, number | null>>({});
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const roster = useRoster(groupId);
  const publish = useApiMutation(publishManualMarks);

  const pickGroup = (g: string) => {
    setGroupId(g);
    setMarks({});
    const c = classes.find((x) => x.group.id === g)!;
    if (!c.subjects.includes(subject)) setSubject(c.subjects[0]);
  };
  const students = roster.data ?? [];
  const value = (id: string) => (id in marks ? marks[id] : 0);
  const present = students.filter((s) => value(s.id) !== null);
  const avg = present.length ? present.reduce((sum, s) => sum + (value(s.id) ?? 0), 0) / present.length : 0;

  const ask = () => {
    if (title.trim().length < 2) return setError(t("titleError"));
    setError(null);
    setConfirm(true);
  };
  const doPublish = () =>
    publish.mutate([{ groupId, subjectId: subject, title, date: today(), max, marks: Object.fromEntries(students.map((s) => [s.id, value(s.id)])) }], {
      onSuccess: () => {
        toast(t("published", { n: present.length }), { tone: "success" });
        router.push("/teacher/tests");
      },
      onError: () => {
        setConfirm(false);
        setError(t("failed"));
      },
    });

  return (
    <div className="space-y-5">
      <Card>
        <CardBody className="space-y-4">
          <GroupPicker classes={classes} value={groupId} onChange={pickGroup} />
          {cls.subjects.length > 1 && (
            <fieldset>
              <legend className="mb-2 font-medium text-ink">{t("subject")}</legend>
              <div className="flex flex-wrap gap-2">
                {cls.subjects.map((s) => (
                  <Chip key={s} selected={s === subject} onClick={() => setSubject(s)}>
                    {ts(s)}
                  </Chip>
                ))}
              </div>
            </fieldset>
          )}
          <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
            <Field label={t("testTitle")} required>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder={t("testTitlePh")} />
            </Field>
            <Field label={t("outOf")}>
              <Stepper
                value={max}
                onChange={(v) => {
                  setMax(v);
                  setMarks((m) => Object.fromEntries(Object.entries(m).map(([k, x]) => [k, x === null ? null : Math.min(x, v)])));
                }}
                min={1}
                max={100}
                step={1}
                label={t("outOf")}
              />
            </Field>
          </div>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title={t("listTitle", { group: cls.group.name })} description={t("hint")} />
        <QueryView query={roster} empty={{ title: t("noStudents") }} loading={<LoadingCard lines={6} />}>
          {(list) => (
            <ul className="divide-y divide-line">
              {list.map((s) => {
                const v = value(s.id);
                return (
                  <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <span className="w-6 text-sm font-semibold tabular-nums text-body">{s.rollNo}</span>
                    <span className="min-w-0 flex-1 truncate font-medium text-ink">{s.name}</span>
                    {v !== null && <Stepper value={v} onChange={(x) => setMarks((m) => ({ ...m, [s.id]: x }))} max={max} label={t("marksOf", { name: s.name })} />}
                    <Switch checked={v === null} onChange={(absent) => setMarks((m) => ({ ...m, [s.id]: absent ? null : 0 }))} label={t("absent")} className="shrink-0" />
                  </li>
                );
              })}
            </ul>
          )}
        </QueryView>
      </Card>
      <p className="text-body" aria-live="polite">
        {t("average", { avg: avg.toFixed(1), max, n: present.length })}
      </p>
      {error && (
        <p role="alert" className="font-medium text-danger">
          {error}
        </p>
      )}
      <Button size="lg" icon={<Send aria-hidden />} onClick={ask} disabled={!students.length}>
        {t("publish")}
      </Button>
      <Modal
        open={confirm}
        onOpenChange={setConfirm}
        title={t("confirmTitle")}
        description={t("confirmBody", { n: present.length, title })}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(false)}>
              {t("cancel")}
            </Button>
            <Button icon={<Send aria-hidden />} loading={publish.isPending} onClick={doPublish}>
              {t("publishNow")}
            </Button>
          </>
        }
      />
    </div>
  );
}
