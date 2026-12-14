"use client";

import { ArrowLeft, Camera, CheckCircle2, Images, Info, RotateCcw, Sparkles, Trash2, UserCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { QuestionMarksList } from "@/components/features/copy-viewer";
import { HandwritingCard } from "@/components/features/handwriting-card";
import { ChildScope, firstName } from "@/components/parent/child-scope";
import { StepDots } from "@/components/auth/auth-shell";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, LoadingCard } from "@/components/ui/feedback";
import { Field, Select } from "@/components/ui/field";
import { QueryView } from "@/components/ui/query-view";
import { submitHomework, type ChildSummary, type HomeworkItem, type UploadPage } from "@/lib/api";
import { useApiMutation, useParentHomework } from "@/lib/api/hooks";
import type { HomeworkSubmission, QualityCheck } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { ACCEPT, checkPhoto, isAllowedFile } from "@/lib/photo-quality";

const MAX_PAGES = 6;
/** A page the parent added. The photo stays on the phone in this demo (BACKEND: private storage, signed link). */
interface Page {
  id: string;
  source: UploadPage["source"];
  url?: string;
  isPdf?: boolean;
  quality: QualityCheck;
}
type Problem = "blurry" | "dark" | "cropped" | "type";

export default function UploadPage() {
  const t = useTranslations("parent.upload");
  return (
    <>
      <PageHeader
        title={t("title")}
        intro={t("intro")}
        back={
          <Link href="/parent/homework" className={buttonVariants({ variant: "ghost", size: "compact", className: "-ml-3" })}>
            <ArrowLeft aria-hidden /> {t("back")}
          </Link>
        }
      />
      <Suspense fallback={<LoadingCard lines={6} />}>
        <ChildScope>{(child) => <UploadFlow key={child.student.id} child={child} />}</ChildScope>
      </Suspense>
    </>
  );
}

function UploadFlow({ child }: { child: ChildSummary }) {
  const t = useTranslations("parent.upload");
  const list = useParentHomework(child.student.id);
  const params = useSearchParams();
  // Keep the list as it was when the screen opened: after submitting, the item
  // is no longer "to upload", but the result must stay on screen.
  const [frozen, setFrozen] = useState<HomeworkItem[] | null>(null);
  if (frozen === null && list.data) setFrozen(list.data.filter((i) => i.canUpload));
  if (frozen === null) return <QueryView query={list} empty={{ title: t("nothingTitle") }} loading={<LoadingCard lines={6} />}>{() => null}</QueryView>;
  if (frozen.length === 0) {
    return (
      <EmptyState
        title={t("nothingTitle")}
        body={t("nothingBody")}
        action={<Link href="/parent/homework" className={buttonVariants({ variant: "secondary" })}>{t("back")}</Link>}
      />
    );
  }
  return <Steps child={child} items={frozen} initial={params.get("submission")} />;
}

function Steps({ child, items, initial }: { child: ChildSummary; items: HomeworkItem[]; initial: string | null }) {
  const t = useTranslations("parent.upload");
  const ts = useTranslations("subjects");
  const router = useRouter();
  const name = firstName(child.student.name);
  const [subId, setSubId] = useState(items.find((i) => i.submission.id === initial)?.submission.id ?? items[0].submission.id);
  const item = items.find((i) => i.submission.id === subId);
  const [pages, setPages] = useState<Page[]>([]);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [checkingPhoto, setCheckingPhoto] = useState(false);
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);
  const [result, setResult] = useState<HomeworkSubmission | null>(null);
  const [failed, setFailed] = useState(false);
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const submit = useApiMutation(submitHomework);

  // Free the photo previews when leaving.
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    heading.current?.focus();
  }, [step]);

  const addPage = (p: Page) => {
    const bad = p.quality.blurry ? "blurry" : p.quality.dark ? "dark" : p.quality.cropped ? "cropped" : null;
    setProblem(bad);
    // A bad photo is never added and never sent for checking.
    if (!bad) setPages((ps) => [...ps, p].slice(0, MAX_PAGES));
    else if (p.url) URL.revokeObjectURL(p.url);
  };

  const onFile = async (file: File | undefined, source: "camera" | "gallery") => {
    if (!file) return;
    if (!isAllowedFile(file)) return setProblem("type");
    setCheckingPhoto(true);
    try {
      const quality = await checkPhoto(file);
      const url = file.type === "application/pdf" ? undefined : URL.createObjectURL(file);
      if (url) urls.current.push(url);
      addPage({ id: crypto.randomUUID(), source, url, isPdf: file.type === "application/pdf", quality });
    } catch {
      setProblem("type");
    } finally {
      setCheckingPhoto(false);
    }
  };

  const sample = (kind: "clear" | "blurry" | "dark") =>
    addPage({ id: crypto.randomUUID(), source: "sample", quality: { blurry: kind === "blurry", dark: kind === "dark", cropped: false, score: kind === "clear" ? 0.9 : 0.3 } });

  const send = async () => {
    if (!item || pages.length === 0) return;
    setStep(2);
    setFailed(false);
    // Let the "checking" moment be seen, but never fake a long wait.
    const minWait = new Promise((r) => setTimeout(r, 1600));
    try {
      const sub = await submit.mutateAsync([item.submission.id, pages.map((p) => ({ source: p.source, quality: p.quality }))]);
      await minWait;
      setResult(sub);
      setStep(3);
    } catch {
      setFailed(true);
      setStep(1);
    }
  };

  const stepNames = [t("steps.photo"), t("steps.submit"), t("steps.check"), t("steps.result")];
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Card className="space-y-5 p-5 sm:p-6">
        <StepDots steps={stepNames} current={step} label={t("stepOf", { n: step + 1, total: 4 })} />

        {step === 0 && (
          <>
            <h2 ref={heading} tabIndex={-1} className="text-2xl font-bold focus:outline-none">
              {t("photoTitle")}
            </h2>
            {items.length > 1 && (
              <Field label={t("which")}>
                <Select
                  value={subId}
                  onChange={(e) => {
                    setSubId(e.target.value);
                    setPages([]);
                    setProblem(null);
                  }}
                >
                  {items.map((i) => (
                    <option key={i.submission.id} value={i.submission.id}>
                      {ts(i.assignment.subjectId)} · {i.assignment.title} · {formatDate(i.assignment.dueAt)}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            {item && items.length === 1 && (
              <p className="rounded-[var(--radius-md)] bg-paper p-3 text-body">
                <strong className="text-ink">{ts(item.assignment.subjectId)} · {item.assignment.title}</strong> · {t("dueOn", { date: formatDate(item.assignment.dueAt) })}
              </p>
            )}

            {/* The guide: what a good photo looks like. */}
            <div className="relative mx-auto aspect-[3/4] w-full max-w-xs overflow-hidden rounded-[var(--radius-lg)] bg-navy-900 p-6">
              <div className="relative h-full rounded-sm bg-white/95 p-3 opacity-90">
                <HandwritingCard sample="equations" className="h-full border-0 shadow-none" />
              </div>
              {["left-3 top-3 border-l-4 border-t-4", "right-3 top-3 border-r-4 border-t-4", "bottom-3 left-3 border-b-4 border-l-4", "bottom-3 right-3 border-b-4 border-r-4"].map((c) => (
                <span key={c} aria-hidden className={cn("absolute size-8 rounded-sm border-orange", c)} />
              ))}
              <p className="absolute inset-x-0 bottom-0 bg-navy/80 px-3 py-2 text-center text-sm font-medium text-white">{t("guide")}</p>
            </div>
            <ul className="grid gap-1 text-sm text-body sm:grid-cols-3">
              {(["tip1", "tip2", "tip3"] as const).map((k) => (
                <li key={k} className="flex items-start gap-1.5">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                  {t(k)}
                </li>
              ))}
            </ul>

            <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { void onFile(e.target.files?.[0], "camera"); e.target.value = ""; }} />
            <input ref={gallery} type="file" accept={ACCEPT} className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { void onFile(e.target.files?.[0], "gallery"); e.target.value = ""; }} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Button size="lg" variant="cta" icon={<Camera aria-hidden />} loading={checkingPhoto} disabled={pages.length >= MAX_PAGES} onClick={() => camera.current?.click()}>
                {pages.length ? t("addPage") : t("takePhoto")}
              </Button>
              <Button size="lg" variant="secondary" icon={<Images aria-hidden />} disabled={checkingPhoto || pages.length >= MAX_PAGES} onClick={() => gallery.current?.click()}>
                {t("gallery")}
              </Button>
            </div>

            <div aria-live="assertive">
              {problem && (
                <div role="alert" className="flex gap-3 rounded-[var(--radius-md)] border border-danger/40 bg-danger-bg p-4">
                  <RotateCcw className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden />
                  <div>
                    <p className="font-semibold text-ink">{t(`problem.${problem}`)}</p>
                    <p className="mt-0.5 text-body">{t("notSent")}</p>
                  </div>
                </div>
              )}
            </div>
            <div aria-live="polite">
              {pages.length > 0 && !problem && (
                <p className="flex items-center gap-2 rounded-[var(--radius-md)] bg-success-bg p-3 font-medium text-success">
                  <CheckCircle2 className="size-5 shrink-0" aria-hidden />
                  {t("clear", { n: pages.length })}
                </p>
              )}
            </div>

            {pages.length > 0 && <PageStrip pages={pages} onRemove={(id) => setPages((ps) => ps.filter((p) => p.id !== id))} />}

            <details className="rounded-[var(--radius-md)] border border-dashed border-line-strong p-3 text-sm">
              <summary className="min-h-11 cursor-pointer content-center font-semibold text-muted">{t("demoSamples")}</summary>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button size="compact" variant="secondary" onClick={() => sample("clear")}>{t("sampleClear")}</Button>
                <Button size="compact" variant="secondary" onClick={() => sample("blurry")}>{t("sampleBlurry")}</Button>
                <Button size="compact" variant="secondary" onClick={() => sample("dark")}>{t("sampleDark")}</Button>
              </div>
            </details>

            <Button size="lg" block disabled={pages.length === 0} onClick={() => setStep(1)}>
              {t("next")}
            </Button>
          </>
        )}

        {step === 1 && item && (
          <>
            <h2 ref={heading} tabIndex={-1} className="text-2xl font-bold focus:outline-none">
              {t("submitTitle")}
            </h2>
            <p className="text-body">{t("submitBody", { n: pages.length, title: item.assignment.title, child: name })}</p>
            <PageStrip pages={pages} />
            {failed && (
              <p role="alert" className="rounded-[var(--radius-md)] bg-danger-bg p-3 font-medium text-danger">
                {t("failed")}
              </p>
            )}
            <div className="flex gap-3">
              <Button variant="secondary" onClick={() => setStep(0)}>
                {t("backStep")}
              </Button>
              <Button className="flex-1" size="lg" variant="cta" onClick={() => void send()}>
                {t("submit", { n: pages.length })}
              </Button>
            </div>
          </>
        )}

        {step === 2 && (
          <div className="space-y-5 py-4 text-center" role="status">
            <div className="relative mx-auto h-40 w-32 overflow-hidden rounded-[var(--radius-md)] border border-line bg-white shadow-soft">
              <HandwritingCard sample="equations" className="h-full border-0 shadow-none" />
              <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-brand-500 shadow-[0_0_12px_var(--color-brand-500)] motion-safe:animate-[scan_1.6s_ease-in-out_infinite]" />
            </div>
            <h2 ref={heading} tabIndex={-1} className="text-2xl font-bold focus:outline-none">
              {t("checkingTitle")}
            </h2>
            <p className="text-body">{t("checkingBody")}</p>
          </div>
        )}

        {step === 3 && result && <Result result={result} item={items.find((i) => i.submission.id === result.id)!} child={name} headingRef={heading} onDone={() => router.push("/parent/homework")} />}
      </Card>
      <p className="flex items-start gap-2 text-sm text-body">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        {t("childMode", { child: name })}
      </p>
    </div>
  );
}

function PageStrip({ pages, onRemove }: { pages: Page[]; onRemove?: (id: string) => void }) {
  const t = useTranslations("parent.upload");
  return (
    <ol className="flex gap-3 overflow-x-auto pb-1">
      {pages.map((p, i) => (
        <li key={p.id} className="relative w-24 shrink-0">
          <div className="aspect-[3/4] overflow-hidden rounded-[var(--radius-md)] border border-line bg-white">
            {p.url ? (
              // A local preview of the parent's own photo (blob: URL); next/image is not used for blobs.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.url} alt={t("pageAlt", { n: i + 1 })} className="size-full object-cover" />
            ) : p.isPdf ? (
              <span className="grid size-full place-items-center text-sm font-bold text-muted">PDF</span>
            ) : (
              <HandwritingCard sample="equations" className="size-full border-0 shadow-none" />
            )}
          </div>
          <span className="mt-1 block text-center text-xs text-muted">{t("pageN", { n: i + 1 })}</span>
          {onRemove && (
            <button type="button" onClick={() => onRemove(p.id)} aria-label={t("remove", { n: i + 1 })} className="absolute -right-2 -top-2 grid size-11 place-items-center">
              <span className="grid size-7 place-items-center rounded-full bg-navy text-white shadow-soft">
                <Trash2 className="size-3.5" aria-hidden />
              </span>
            </button>
          )}
        </li>
      ))}
    </ol>
  );
}

function Result({ result, item, child, headingRef, onDone }: { result: HomeworkSubmission; item: HomeworkItem; child: string; headingRef: React.RefObject<HTMLHeadingElement | null>; onDone: () => void }) {
  const t = useTranslations("parent.upload");
  if (result.status === "needs_teacher") {
    return (
      <div className="space-y-4 text-center">
        <span aria-hidden className="mx-auto grid size-16 place-items-center rounded-full bg-info-bg text-info">
          <UserCheck className="size-8" />
        </span>
        <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-bold focus:outline-none">
          {t("teacherTitle")}
        </h2>
        <p className="text-body">{t("teacherBody", { teacher: item.teacher, child })}</p>
        <Button size="lg" block onClick={onDone}>
          {t("done")}
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="text-center">
        <p className="font-display text-5xl font-bold tabular text-navy">
          {result.result?.marks}
          <span className="text-2xl text-muted"> / {result.result?.max}</span>
        </p>
        <h2 ref={headingRef} tabIndex={-1} className="mt-2 inline-flex items-center gap-2 text-xl font-bold focus:outline-none">
          <Sparkles className="size-5 text-brand-600" aria-hidden /> {t("resultTitle")}
        </h2>
        <p className="mt-1 text-body">{t("resultBody", { child, teacher: item.teacher })}</p>
      </div>
      {result.ai && (
        <div className="overflow-hidden rounded-[var(--radius-md)] border border-line">
          <QuestionMarksList results={result.ai.questions} />
        </div>
      )}
      {result.status === "late" && <p className="text-sm text-body">{t("lateNote")}</p>}
      <Button size="lg" block onClick={onDone}>
        {t("done")}
      </Button>
    </div>
  );
}

