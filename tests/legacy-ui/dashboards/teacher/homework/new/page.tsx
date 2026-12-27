"use client";

import { ArrowLeft, FileUp, Send, Sparkles, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { GroupPicker } from "@/components/teacher/group-picker";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { LoadingCard } from "@/components/ui/feedback";
import { Field, Input, Textarea } from "@/components/ui/field";
import { QueryView } from "@/components/ui/query-view";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { postHomework, sampleQuestions, type MyClass, type SubjectId } from "@/lib/api";
import { today } from "@/lib/api/access";
import { useApiMutation, useMyClasses } from "@/lib/api/hooks";
import { isoDay } from "@/lib/fixtures/rng";
import { formatDate } from "@/lib/format";
import { ACCEPT, isAllowedFile, MAX_BYTES } from "@/lib/photo-quality";

const DUE = ["tomorrow", "dayAfter", "monday", "other"] as const;

function dueDay(kind: (typeof DUE)[number]): string {
  const d = new Date();
  if (kind === "tomorrow") d.setDate(d.getDate() + 1);
  if (kind === "dayAfter") d.setDate(d.getDate() + 2);
  if (kind === "monday") d.setDate(d.getDate() + (((8 - d.getDay()) % 7) || 7));
  return isoDay(d);
}

export default function PostHomeworkPage() {
  const t = useTranslations("teacher.post");
  const classes = useMyClasses();
  const back = (
    <Link href="/teacher/homework" className={buttonVariants({ variant: "ghost", size: "compact", className: "-ml-3" })}>
      <ArrowLeft aria-hidden /> {t("back")}
    </Link>
  );
  return (
    <>
      <PageHeader back={back} title={t("title")} intro={t("intro")} />
      <QueryView query={classes} isEmpty={(cs) => !cs.some((c) => c.subjects.length)} empty={{ title: t("noSubjects") }} loading={<LoadingCard lines={10} />}>
        {(cs) => <PostForm classes={cs.filter((c) => c.subjects.length)} />}
      </QueryView>
    </>
  );
}

function PostForm({ classes }: { classes: MyClass[] }) {
  const t = useTranslations("teacher.post");
  const ts = useTranslations("subjects");
  const router = useRouter();
  const [groupId, setGroupId] = useState(classes[0].group.id);
  const cls = classes.find((c) => c.group.id === groupId)!;
  const [subject, setSubject] = useState<SubjectId>(cls.subjects[0]);
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [due, setDue] = useState<(typeof DUE)[number]>("tomorrow");
  const [otherDay, setOtherDay] = useState(dueDay("dayAfter"));
  const [time, setTime] = useState("18:00");
  const aiAllowed = cls.aiSubjects.includes(subject);
  const [mode, setMode] = useState<"ai_auto" | "teacher_only">(aiAllowed ? "ai_auto" : "teacher_only");
  const [useKey, setUseKey] = useState(true);
  const [worksheet, setWorksheet] = useState<string | null>(null);
  const [maxMarks, setMaxMarks] = useState(10);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const post = useApiMutation(postHomework);
  const key = useMemo(() => sampleQuestions(subject, cls.group.classLevel), [subject, cls.group.classLevel]);

  const pickGroup = (g: string) => {
    setGroupId(g);
    const c = classes.find((x) => x.group.id === g)!;
    const s = c.subjects.includes(subject) ? subject : c.subjects[0];
    setSubject(s);
    setMode(c.aiSubjects.includes(s) ? "ai_auto" : "teacher_only");
  };
  const pickSubject = (s: SubjectId) => {
    setSubject(s);
    setMode(cls.aiSubjects.includes(s) ? "ai_auto" : "teacher_only");
  };
  const onFile = (f: File | undefined) => {
    if (!f) return;
    if (!isAllowedFile(f) || f.size > MAX_BYTES) return setErrors((e) => ({ ...e, file: t("fileError") }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== "file")));
    setWorksheet(f.name);
  };

  const day = due === "other" ? otherDay : dueDay(due);
  const dueAt = new Date(`${day}T${time}:00`);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (title.trim().length < 2) errs.title = t("titleError");
    if (!(dueAt > new Date())) errs.due = t("dueError");
    if (mode === "ai_auto" && (!useKey || !key)) errs.key = t("keyError");
    setErrors(errs);
    if (errs.title) return titleRef.current?.focus();
    if (Object.keys(errs).length) return;
    const questions = mode === "ai_auto" && key ? key.questions : [];
    post.mutate(
      [{ groupId, subjectId: subject, title, instructions, dueAt: dueAt.toISOString(), checkMode: mode, hasWorksheet: !!worksheet, questions, maxMarks: questions.length ? questions.reduce((s, q) => s + q.marks, 0) : maxMarks }],
      {
        onSuccess: (hw) => {
          toast(t("posted", { group: cls.group.name }), { tone: "success" });
          router.push(`/teacher/homework/${hw.id}`);
        },
        onError: () => setErrors({ form: t("failed") }),
      },
    );
  };

  return (
    <form onSubmit={submit} noValidate className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
      <Card>
        <CardBody className="space-y-5">
          <GroupPicker classes={classes} value={groupId} onChange={pickGroup} label={t("forGroup")} />
          {cls.subjects.length > 1 && (
            <fieldset>
              <legend className="mb-2 font-medium text-ink">{t("subject")}</legend>
              <div className="flex flex-wrap gap-2">
                {cls.subjects.map((s) => (
                  <Chip key={s} selected={s === subject} onClick={() => pickSubject(s)}>
                    {ts(s)}
                  </Chip>
                ))}
              </div>
            </fieldset>
          )}
          <Field label={t("titleLabel")} error={errors.title} required>
            <Input ref={titleRef} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder={t("titlePh")} aria-invalid={!!errors.title} />
          </Field>
          <Field label={t("what")} hint={t("whatHint")}>
            <Textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} maxLength={500} rows={3} />
          </Field>
          <fieldset>
            <legend className="mb-2 font-medium text-ink">{t("due")}</legend>
            <div className="flex flex-wrap gap-2">
              {DUE.map((d) => (
                <Chip key={d} selected={due === d} onClick={() => setDue(d)}>
                  {t(`dueOpt.${d}`)}
                </Chip>
              ))}
            </div>
            <div className="mt-3 grid max-w-md grid-cols-2 gap-3">
              {due === "other" && (
                <Field label={t("day")}>
                  <Input type="date" min={today()} value={otherDay} onChange={(e) => setOtherDay(e.target.value)} />
                </Field>
              )}
              <Field label={t("time")}>
                <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
              </Field>
            </div>
            <p className="mt-2 text-sm text-body">{t("dueSummary", { date: formatDate(day), time })}</p>
            {errors.due && (
              <p role="alert" className="mt-1 font-medium text-danger">
                {errors.due}
              </p>
            )}
          </fieldset>
          <div>
            <input ref={fileRef} type="file" accept={ACCEPT} className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => onFile(e.target.files?.[0])} />
            <Button type="button" variant="secondary" icon={<FileUp aria-hidden />} onClick={() => fileRef.current?.click()}>
              {worksheet ? t("worksheetChange") : t("worksheet")}
            </Button>
            {worksheet && <p className="mt-2 text-sm text-body">{t("worksheetAdded", { name: worksheet })}</p>}
            {errors.file && (
              <p role="alert" className="mt-1 font-medium text-danger">
                {errors.file}
              </p>
            )}
          </div>
        </CardBody>
      </Card>

      <div className="space-y-5">
        <Card>
          <CardBody className="space-y-4">
            <fieldset>
              <legend className="mb-2 font-medium text-ink">{t("whoChecks")}</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                <ModeOption selected={mode === "ai_auto"} disabled={!aiAllowed} onClick={() => setMode("ai_auto")} icon={<Sparkles aria-hidden />} title={t("ai")} body={aiAllowed ? t("aiBody") : t("aiNotYet", { subject: ts(subject) })} />
                <ModeOption selected={mode === "teacher_only"} onClick={() => setMode("teacher_only")} icon={<UserRound aria-hidden />} title={t("me")} body={t("meBody")} />
              </div>
            </fieldset>
            {mode === "ai_auto" && key && (
              <div className="rounded-[var(--radius-md)] bg-brand-50 p-4">
                <Switch checked={useKey} onChange={setUseKey} label={t("useKey")} description={t("useKeyBody", { n: key.questions.length, marks: key.questions.reduce((s, q) => s + q.marks, 0) })} />
                <p className="mt-2 text-sm text-body">{t("keyNote")}</p>
                {errors.key && (
                  <p role="alert" className="mt-1 font-medium text-danger">
                    {errors.key}
                  </p>
                )}
              </div>
            )}
            {mode === "teacher_only" && (
              <Field label={t("maxMarks")}>
                <Input type="number" inputMode="numeric" min={1} max={100} value={maxMarks} onChange={(e) => setMaxMarks(Math.max(1, Math.min(100, Number(e.target.value) || 1)))} className="max-w-32" />
              </Field>
            )}
          </CardBody>
        </Card>
        {errors.form && (
          <p role="alert" className="font-medium text-danger">
            {errors.form}
          </p>
        )}
        <Button type="submit" size="lg" block icon={<Send aria-hidden />} loading={post.isPending}>
          {t("submit")}
        </Button>
        <p className="text-sm text-muted">{t("submitNote")}</p>
      </div>
    </form>
  );
}

function ModeOption({ selected, disabled, onClick, icon, title, body }: { selected: boolean; disabled?: boolean; onClick: () => void; icon: React.ReactNode; title: string; body: string }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className="flex flex-col items-start gap-1 rounded-[var(--radius-md)] border border-line-strong p-4 text-left transition-colors hover:bg-brand-50 disabled:cursor-not-allowed disabled:bg-cream disabled:hover:bg-cream aria-pressed:border-brand-600 aria-pressed:bg-brand-50 aria-pressed:ring-2 aria-pressed:ring-brand-600"
    >
      <span className="flex items-center gap-2 font-semibold text-navy [&>svg]:size-5">
        {icon} {title}
      </span>
      <span className="text-sm text-body">{body}</span>
    </button>
  );
}
