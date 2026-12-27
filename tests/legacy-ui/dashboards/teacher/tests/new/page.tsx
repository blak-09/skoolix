"use client";

import { ArrowLeft, ArrowRight, Camera, CheckCircle2, FileUp, Images, Loader2, ShieldCheck, Sparkles, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useRef, useState } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { GroupPicker } from "@/components/teacher/group-picker";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { LoadingCard } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/field";
import { ProgressBar } from "@/components/ui/progress";
import { QueryView } from "@/components/ui/query-view";
import { Stepper } from "@/components/ui/stepper";
import { addTestCopies, createTest, runTestAiCheck, sampleQuestions, type AiRun, type MyClass, type QualityCheck, type Question, type Student, type SubjectId, type TestDetail } from "@/lib/api";
import { today } from "@/lib/api/access";
import { useApiMutation, useMyClasses, useTestDetail } from "@/lib/api/hooks";
import { cn } from "@/lib/cn";
import { formatRupees } from "@/lib/format";
import { ACCEPT, checkPhoto, isAllowedFile } from "@/lib/photo-quality";

const STEPS = ["details", "copies", "check", "review"] as const;
const bad = (q: QualityCheck) => q.blurry || q.dark || q.cropped;

export default function NewTestPage() {
  const t = useTranslations("teacher.wizard");
  const back = (
    <Link href="/teacher/tests" className={buttonVariants({ variant: "ghost", size: "compact", className: "-ml-3" })}>
      <ArrowLeft aria-hidden /> {t("back")}
    </Link>
  );
  return (
    <>
      <PageHeader back={back} title={t("title")} intro={t("intro")} />
      <Suspense fallback={<LoadingCard lines={10} />}>
        <Wizard />
      </Suspense>
    </>
  );
}

function StepBar({ step }: { step: number }) {
  const t = useTranslations("teacher.wizard");
  return (
    <ol className="mb-5 grid grid-cols-4 gap-2" aria-label={t("stepsLabel")}>
      {STEPS.map((s, i) => (
        <li key={s} aria-current={i === step ? "step" : undefined} className={cn("rounded-[var(--radius-md)] border px-2 py-2 text-center text-sm font-semibold sm:px-3 sm:text-left", i === step ? "border-brand-600 bg-brand-600 text-white" : i < step ? "border-success-border bg-success-bg text-success" : "border-line bg-surface text-body")}>
          <span className="mr-1 tabular-nums">{i + 1}</span>
          <span className="hidden sm:inline">{t(`step.${s}`)}</span>
          <span className="sr-only sm:hidden">{t(`step.${s}`)}</span>
        </li>
      ))}
    </ol>
  );
}

function Wizard() {
  const params = useSearchParams();
  const testId = params.get("test");
  return testId ? <Resume key={testId} testId={testId} /> : <DetailsStep />;
}

function Resume({ testId }: { testId: string }) {
  const t = useTranslations("teacher.wizard");
  const q = useTestDetail(testId);
  const [run, setRun] = useState<AiRun | null>(null);
  return (
    <QueryView query={q} empty={{ title: t("notFound") }} loading={<LoadingCard lines={10} />}>
      {(d) =>
        run || d.test.status !== "draft" ? (
          <>
            <StepBar step={3} />
            <Done testId={d.test.id} run={run} />
          </>
        ) : (
          <CopiesStep detail={d} onDone={setRun} />
        )
      }
    </QueryView>
  );
}

/* ---------- step 1 ---------- */

function DetailsStep() {
  const t = useTranslations("teacher.wizard");
  const classes = useMyClasses();
  return (
    <>
      <StepBar step={0} />
      <QueryView query={classes} isEmpty={(cs) => !cs.some((c) => c.subjects.length)} empty={{ title: t("noSubjects") }} loading={<LoadingCard lines={8} />}>
        {(cs) => <DetailsForm classes={cs.filter((c) => c.subjects.length)} />}
      </QueryView>
    </>
  );
}

function DetailsForm({ classes }: { classes: MyClass[] }) {
  const t = useTranslations("teacher.wizard");
  const ts = useTranslations("subjects");
  const router = useRouter();
  const [groupId, setGroupId] = useState(classes[0].group.id);
  const cls = classes.find((c) => c.group.id === groupId)!;
  const [subject, setSubject] = useState<SubjectId>(cls.subjects[0]);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(today());
  const [questions, setQuestions] = useState<Question[]>([]);
  const [paper, setPaper] = useState<string | null>(null);
  const [keyFile, setKeyFile] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const paperRef = useRef<HTMLInputElement>(null);
  const keyRef = useRef<HTMLInputElement>(null);
  const create = useApiMutation(createTest);
  const total = questions.reduce((s, q) => s + q.marks, 0);

  const pickGroup = (g: string) => {
    setGroupId(g);
    const c = classes.find((x) => x.group.id === g)!;
    if (!c.subjects.includes(subject)) setSubject(c.subjects[0]);
    setQuestions([]);
  };
  const useSample = () => {
    const s = sampleQuestions(subject, cls.group.classLevel, 1);
    if (!s) return setError(t("noSample"));
    setError(null);
    setQuestions(s.questions);
    if (!title) setTitle(t("sampleTitle"));
  };
  const setQ = (i: number, patch: Partial<Question>) => setQuestions((qs) => qs.map((q, j) => (j === i ? { ...q, ...patch } : q)));
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2) return setError(t("titleError"));
    if (!questions.length) return setError(t("questionsError"));
    if (questions.some((q) => !q.answer.trim())) return setError(t("keyError"));
    setError(null);
    create.mutate([{ groupId, subjectId: subject, title, date, questions }], {
      onSuccess: (test) => router.replace(`/teacher/tests/new?test=${test.id}`),
      onError: () => setError(t("failed")),
    });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <Card>
        <CardHeader title={t("detailsTitle")} />
        <CardBody className="space-y-5">
          <GroupPicker classes={classes} value={groupId} onChange={pickGroup} />
          {cls.subjects.length > 1 && (
            <fieldset>
              <legend className="mb-2 font-medium text-ink">{t("subject")}</legend>
              <div className="flex flex-wrap gap-2">
                {cls.subjects.map((s) => (
                  <Chip
                    key={s}
                    selected={s === subject}
                    onClick={() => {
                      setSubject(s);
                      setQuestions([]);
                    }}
                  >
                    {ts(s)}
                  </Chip>
                ))}
              </div>
            </fieldset>
          )}
          {!cls.aiSubjects.includes(subject) && <p className="rounded-[var(--radius-md)] bg-warning-bg p-3 text-ink">{t("notAiSubject", { subject: ts(subject) })}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("testTitle")} required>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder={t("testTitlePh")} />
            </Field>
            <Field label={t("date")}>
              <Input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
            </Field>
          </div>
          <div className="flex flex-wrap gap-2">
            <input ref={paperRef} type="file" accept={ACCEPT} className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => e.target.files?.[0] && isAllowedFile(e.target.files[0]) && setPaper(e.target.files[0].name)} />
            <input ref={keyRef} type="file" accept={ACCEPT} className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => e.target.files?.[0] && isAllowedFile(e.target.files[0]) && setKeyFile(e.target.files[0].name)} />
            <Button type="button" variant="secondary" icon={paper ? <CheckCircle2 aria-hidden /> : <FileUp aria-hidden />} onClick={() => paperRef.current?.click()}>
              {paper ? t("paperAdded") : t("paper")}
            </Button>
            <Button type="button" variant="secondary" icon={keyFile ? <CheckCircle2 aria-hidden /> : <FileUp aria-hidden />} onClick={() => keyRef.current?.click()}>
              {keyFile ? t("keyAdded") : t("keyFile")}
            </Button>
          </div>
          <p className="text-sm text-muted">{t("filesNote")}</p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title={t("questionsTitle")}
          description={questions.length ? t("totalMarks", { n: total }) : t("questionsIntro")}
          action={
            <Button type="button" variant="secondary" size="compact" icon={<Sparkles aria-hidden />} onClick={useSample}>
              {t("useSample")}
            </Button>
          }
        />
        <CardBody>
          {questions.length === 0 ? (
            <p className="text-body">{t("noQuestions")}</p>
          ) : (
            <ol className="space-y-3">
              {questions.map((q, i) => (
                <li key={q.no} className="grid gap-3 rounded-[var(--radius-md)] border border-line p-3 sm:grid-cols-[1fr_auto] sm:items-end">
                  <div className="space-y-2">
                    <p className="font-medium text-ink">
                      Q{q.no}. {q.prompt}
                    </p>
                    <Field label={t("answer", { n: q.no })}>
                      <Input value={q.answer} onChange={(e) => setQ(i, { answer: e.target.value })} maxLength={120} />
                    </Field>
                  </div>
                  <Stepper value={q.marks} onChange={(v) => setQ(i, { marks: v })} min={1} max={20} step={1} label={t("marksFor", { n: q.no })} />
                </li>
              ))}
            </ol>
          )}
        </CardBody>
      </Card>
      {error && (
        <p role="alert" className="font-medium text-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end">
        <Button type="submit" size="lg" loading={create.isPending}>
          {t("next")} <ArrowRight aria-hidden />
        </Button>
      </div>
    </form>
  );
}

/* ---------- step 2 ---------- */

interface Item {
  studentId: string;
  quality: QualityCheck;
  pages: number;
  /** File name, or "sample". Never shown to anyone but this teacher. */
  source: string;
}

function CopiesStep({ detail, onDone }: { detail: TestDetail; onDone: (r: AiRun) => void }) {
  const t = useTranslations("teacher.wizard");
  const [items, setItems] = useState<Item[]>(() => (detail.test.uploads ?? []).map((u) => ({ ...u, source: "sample" })));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const retakeRef = useRef<HTMLInputElement>(null);
  const retakeFor = useRef<string | null>(null);
  const add = useApiMutation(addTestCopies);
  const run = useApiMutation(runTestAiCheck);
  const roster = detail.roster;
  const byStudent = new Map(items.map((i) => [i.studentId, i]));
  const blurry = items.filter((i) => bad(i.quality));
  const clear = items.length - blurry.length;

  const addFiles = async (files: File[]) => {
    const ok = files.filter(isAllowedFile);
    if (ok.length < files.length) setError(t("someFilesSkipped"));
    else setError(null);
    if (!ok.length) return;
    setBusy(true);
    // Copies are taken in roll-number order, starting with the first student without one.
    const free = roster.filter((s) => !byStudent.has(s.id));
    const next: Item[] = [];
    for (const [i, f] of ok.slice(0, free.length).entries()) next.push({ studentId: free[i].id, quality: await checkPhoto(f).catch(() => ({ blurry: true, dark: false, cropped: false, score: 0 })), pages: 1, source: f.name });
    setItems((cur) => [...cur, ...next]);
    setBusy(false);
  };
  const addSamples = () => {
    // Two copies come out blurry on purpose, to show the retake warning.
    const blurryIdx = new Set([Math.min(2, roster.length - 1), Math.min(5, roster.length - 1)]);
    setItems(roster.map((s, i) => ({ studentId: s.id, pages: 2, source: "sample", quality: blurryIdx.has(i) ? { blurry: true, dark: false, cropped: false, score: 0.35 } : { blurry: false, dark: false, cropped: false, score: 0.9 } })));
    setError(null);
  };
  const retake = async (f: File | undefined) => {
    const sid = retakeFor.current;
    if (!f || !sid || !isAllowedFile(f)) return;
    const quality = await checkPhoto(f).catch(() => ({ blurry: true, dark: false, cropped: false, score: 0 }));
    setItems((cur) => cur.map((i) => (i.studentId === sid ? { ...i, quality, source: f.name } : i)));
  };
  const sampleRetake = (sid: string) => setItems((cur) => cur.map((i) => (i.studentId === sid ? { ...i, quality: { blurry: false, dark: false, cropped: false, score: 0.88 } } : i)));

  const start = async () => {
    if (!clear) return setError(t("noClear"));
    setError(null);
    setChecking(true);
    try {
      await add.mutateAsync([detail.test.id, items.map(({ studentId, quality, pages }) => ({ studentId, quality, pages }))]);
      const [r] = await Promise.all([run.mutateAsync([detail.test.id]), new Promise((res) => setTimeout(res, 2200))]);
      onDone(r);
    } catch {
      setChecking(false);
      setError(t("failed"));
    }
  };

  if (checking) {
    return (
      <>
        <StepBar step={2} />
        <Card>
          <CardBody className="space-y-4 py-10 text-center">
            <Loader2 aria-hidden className="mx-auto size-10 animate-spin text-brand-600 motion-reduce:animate-none" />
            <h2 className="font-display text-xl font-bold text-navy" role="status">
              {t("checking", { n: clear })}
            </h2>
            <p className="text-body">{t("checkingNote")}</p>
            <ProgressBar value={60} label={t("checkingLabel")} showValue={false} className="mx-auto max-w-sm" />
          </CardBody>
        </Card>
      </>
    );
  }

  return (
    <>
      <StepBar step={1} />
      <div className="grid gap-5 lg:grid-cols-[1fr_1.2fr]">
        <Card>
          <CardHeader title={t("copiesTitle", { title: detail.test.title, group: detail.group.name })} />
          <CardBody className="space-y-4">
            <input ref={fileRef} type="file" accept={ACCEPT} multiple className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => void addFiles([...(e.target.files ?? [])])} />
            <input ref={retakeRef} type="file" accept={ACCEPT} capture="environment" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => void retake(e.target.files?.[0])} />
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                void addFiles([...e.dataTransfer.files]);
              }}
              className={cn("rounded-[var(--radius-lg)] border-2 border-dashed p-6 text-center", drag ? "border-brand-600 bg-brand-50" : "border-line-strong bg-cream")}
            >
              <Images aria-hidden className="mx-auto size-10 text-brand-700" />
              <p className="mt-2 font-semibold text-navy">{t("drop")}</p>
              <p className="text-sm text-body">{t("dropNote")}</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button variant="secondary" icon={<FileUp aria-hidden />} loading={busy} onClick={() => fileRef.current?.click()}>
                  {t("choose")}
                </Button>
                <Button variant="ghost" icon={<Sparkles aria-hidden />} onClick={addSamples}>
                  {t("addSamples", { n: roster.length })}
                </Button>
              </div>
            </div>
            <p className="text-sm text-muted">{t("orderNote")}</p>
            {items.length > 0 && (
              <p className={cn("rounded-[var(--radius-md)] p-3", blurry.length ? "bg-warning-bg text-ink" : "bg-success-bg text-ink")} role="status">
                {blurry.length ? t("addedBlurry", { n: items.length, b: blurry.length, rolls: blurry.map((b) => roster.find((s) => s.id === b.studentId)?.rollNo).join(", ") }) : t("addedClear", { n: items.length })}
              </p>
            )}
            {error && (
              <p role="alert" className="font-medium text-danger">
                {error}
              </p>
            )}
            <Button size="lg" block icon={<Sparkles aria-hidden />} disabled={!items.length} onClick={() => void start()}>
              {t("run", { n: clear })}
            </Button>
            {blurry.length > 0 && <p className="text-sm text-muted">{t("blurrySkipped")}</p>}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title={t("classList")} description={t("classListNote", { have: items.length, total: roster.length })} />
          <ul className="divide-y divide-line">
            {roster.map((s: Student) => {
              const it = byStudent.get(s.id);
              return (
                <li key={s.id} className="flex min-h-14 flex-wrap items-center gap-3 px-4 py-2">
                  <span className="w-6 text-sm font-semibold tabular-nums text-body">{s.rollNo}</span>
                  <span className="min-w-0 flex-1 truncate font-medium text-ink">{s.name}</span>
                  {!it ? (
                    <span className="text-sm text-muted">{t("noCopy")}</span>
                  ) : bad(it.quality) ? (
                    <>
                      <Badge tone="warning" icon={TriangleAlert}>
                        {t("blurry")}
                      </Badge>
                      <Button
                        variant="ghost"
                        size="compact"
                        icon={<Camera aria-hidden />}
                        onClick={() => {
                          if (it.source === "sample") return sampleRetake(s.id);
                          retakeFor.current = s.id;
                          retakeRef.current?.click();
                        }}
                      >
                        {t("retake")}
                      </Button>
                    </>
                  ) : (
                    <Badge tone="success" icon={CheckCircle2}>
                      {t("clear", { pages: it.pages })}
                    </Badge>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </>
  );
}

/* ---------- steps 3–4 ---------- */

function Done({ testId, run }: { testId: string; run: AiRun | null }) {
  const t = useTranslations("teacher.wizard");
  return (
    <Card>
      <CardBody className="space-y-4 py-8 text-center">
        <CheckCircle2 aria-hidden className="mx-auto size-12 text-success" />
        <h2 className="font-display text-2xl font-bold text-navy">{run ? t("doneTitle", { confident: run.confident, look: run.needsLook }) : t("readyTitle")}</h2>
        <p className="mx-auto flex max-w-xl items-start justify-center gap-2 text-body">
          <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-brand-700" />
          {t("nothingVisible")}
        </p>
        {run?.capReached && <p className="mx-auto max-w-xl rounded-[var(--radius-md)] bg-warning-bg p-3 text-ink">{t("capReached")}</p>}
        {run && run.costPaise > 0 && <p className="text-sm text-muted">{t("cost", { n: run.checked, cost: formatRupees(run.costPaise), per: formatRupees(Math.round(run.costPaise / Math.max(1, run.checked))) })}</p>}
        <Link href={`/teacher/tests/${testId}`} className={buttonVariants({ size: "lg" })}>
          {t("openReview")} <ArrowRight aria-hidden />
        </Link>
      </CardBody>
    </Card>
  );
}
