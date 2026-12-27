"use client";

import { ArrowLeft, Camera, CheckCircle2, ImagePlus, Loader2, RotateCcw, Search, Send, Sparkles, Trash2, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, LoadingCard } from "@/components/ui/feedback";
import { Input } from "@/components/ui/field";
import { QueryView } from "@/components/ui/query-view";
import { submitHomework, type CheckRow, type HomeworkSubmission, type PostedHomework, type QualityCheck } from "@/lib/api";
import { useApiMutation, useHomeworkCheck, useTeacherHomework } from "@/lib/api/hooks";
import { cn } from "@/lib/cn";
import { ACCEPT, checkPhoto, isAllowedFile } from "@/lib/photo-quality";

interface Page {
  id: string;
  source: "camera" | "gallery" | "sample";
  quality: QualityCheck;
  url?: string;
}
const bad = (q: QualityCheck) => q.blurry || q.dark || q.cropped;

/**
 * Scan copies on a phone: pick the homework, pick the student, photograph the pages,
 * send for checking. Bad photos are stopped here and never reach the AI.
 * BACKEND: the same flow serves the school's shared "scan corner" login.
 */
export default function ScanPage() {
  const t = useTranslations("teacher.scan");
  const hw = useTeacherHomework();
  const [hwId, setHwId] = useState<string | null>(null);
  const [student, setStudent] = useState<CheckRow | null>(null);
  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      {!hwId ? (
        <QueryView query={hw} isEmpty={(rows) => !rows.some((r) => r.counts.notSubmitted > 0)} empty={{ title: t("nothingOpen"), body: t("nothingOpenBody") }} loading={<LoadingCard lines={6} />}>
          {(rows) => <PickHomework rows={rows.filter((r) => r.counts.notSubmitted > 0)} onPick={setHwId} />}
        </QueryView>
      ) : !student ? (
        <PickStudent hwId={hwId} onBack={() => setHwId(null)} onPick={setStudent} />
      ) : (
        <Capture key={student.submission.id} row={student} onBack={() => setStudent(null)} />
      )}
    </>
  );
}

function PickHomework({ rows, onPick }: { rows: PostedHomework[]; onPick: (id: string) => void }) {
  const t = useTranslations("teacher.scan");
  const ts = useTranslations("subjects");
  return (
    <Card>
      <CardHeader title={t("step1")} />
      <ul className="grid gap-2 p-4 pt-0 sm:grid-cols-2">
        {rows.map((r) => (
          <li key={r.assignment.id}>
            <button type="button" onClick={() => onPick(r.assignment.id)} className="flex min-h-16 w-full flex-col items-start justify-center rounded-[var(--radius-md)] border border-line-strong p-4 text-left hover:bg-brand-50">
              <span className="font-semibold text-navy">{r.assignment.title}</span>
              <span className="text-sm text-body">
                {ts(r.assignment.subjectId)} · {r.group.name} · {t("waiting", { n: r.counts.notSubmitted })}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function PickStudent({ hwId, onBack, onPick }: { hwId: string; onBack: () => void; onPick: (r: CheckRow) => void }) {
  const t = useTranslations("teacher.scan");
  const q = useHomeworkCheck(hwId);
  const [needle, setNeedle] = useState("");
  return (
    <Card>
      <CardHeader
        title={t("step2")}
        description={q.data?.assignment.title}
        action={
          <Button variant="ghost" size="compact" icon={<ArrowLeft aria-hidden />} onClick={onBack}>
            {t("change")}
          </Button>
        }
      />
      <CardBody className="space-y-3">
        <label className="relative block">
          <span className="sr-only">{t("search")}</span>
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted" />
          <Input type="search" inputMode="search" value={needle} onChange={(e) => setNeedle(e.target.value)} placeholder={t("search")} className="pl-10" />
        </label>
        <QueryView query={q} empty={{ title: t("noStudents") }} loading={<LoadingCard lines={6} />}>
          {(d) => {
            const n = needle.trim().toLowerCase();
            const rows = d.rows
              .filter((r) => r.submission.status === "not_submitted")
              .filter((r) => !n || r.student.name.toLowerCase().includes(n) || String(r.student.rollNo) === n)
              .sort((a, b) => a.student.rollNo - b.student.rollNo);
            return rows.length === 0 ? (
              <EmptyState title={t("allIn")} className="py-4" />
            ) : (
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {rows.map((r) => (
                  <li key={r.submission.id}>
                    <button type="button" onClick={() => onPick(r)} className="flex min-h-20 w-full flex-col items-start justify-center rounded-[var(--radius-md)] border border-line-strong p-3 text-left hover:bg-brand-50">
                      <span className="font-display text-2xl font-bold text-navy tabular-nums">{r.student.rollNo}</span>
                      <span className="w-full truncate text-sm font-medium text-ink">{r.student.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            );
          }}
        </QueryView>
      </CardBody>
    </Card>
  );
}

function Capture({ row, onBack }: { row: CheckRow; onBack: () => void }) {
  const t = useTranslations("teacher.scan");
  const [pages, setPages] = useState<Page[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [result, setResult] = useState<HomeworkSubmission | null>(null);
  const [error, setError] = useState<string | null>(null);
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const send = useApiMutation(submitHomework);
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const addPage = (p: Page) => {
    if (bad(p.quality)) {
      // A bad photo is never queued: ask for a retake straight away. It costs nothing.
      setProblem(p.quality.dark ? t("tooDark") : p.quality.cropped ? t("cropped") : t("blurry"));
      if (p.url) URL.revokeObjectURL(p.url);
      return;
    }
    setProblem(null);
    setPages((cur) => [...cur, p].slice(0, 6));
  };
  const onFile = async (f: File | undefined, source: Page["source"]) => {
    if (!f) return;
    if (!isAllowedFile(f)) return setProblem(t("fileType"));
    const quality = await checkPhoto(f).catch(() => ({ blurry: true, dark: false, cropped: false, score: 0 }));
    const url = f.type === "application/pdf" ? undefined : URL.createObjectURL(f);
    if (url) urls.current.push(url);
    addPage({ id: crypto.randomUUID(), source, quality, url });
  };
  const sample = (kind: "clear" | "blurry") => addPage({ id: crypto.randomUUID(), source: "sample", quality: { blurry: kind === "blurry", dark: false, cropped: false, score: kind === "clear" ? 0.9 : 0.3 } });
  const submit = () => {
    setError(null);
    send.mutate([row.submission.id, pages.map(({ source, quality }) => ({ source, quality })), "scan_corner"], {
      onSuccess: setResult,
      onError: () => setError(t("failed")),
    });
  };

  if (result) {
    return (
      <Card>
        <CardBody className="space-y-4 py-8 text-center">
          <CheckCircle2 aria-hidden className="mx-auto size-12 text-success" />
          <h2 className="font-display text-xl font-bold text-navy" role="status">
            {t("sent", { name: row.student.name })}
          </h2>
          <div className="flex justify-center">
            <StatusBadge status={result.status} />
          </div>
          <p className="text-body">{result.status === "needs_teacher" ? t("sentLook") : result.result ? t("sentChecked", { marks: result.result.marks, max: result.result.max }) : t("sentPlain")}</p>
          <Button size="lg" onClick={onBack}>
            {t("nextStudent")}
          </Button>
        </CardBody>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader
        title={t("step3", { name: row.student.name, roll: row.student.rollNo })}
        action={
          <Button variant="ghost" size="compact" icon={<ArrowLeft aria-hidden />} onClick={onBack}>
            {t("change")}
          </Button>
        }
      />
      <CardBody className="space-y-4">
        <ul className="list-disc space-y-1 pl-5 text-body">
          <li>{t("guide1")}</li>
          <li>{t("guide2")}</li>
          <li>{t("guide3")}</li>
        </ul>
        <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { void onFile(e.target.files?.[0], "camera"); e.target.value = ""; }} />
        <input ref={gallery} type="file" accept={ACCEPT} className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { void onFile(e.target.files?.[0], "gallery"); e.target.value = ""; }} />
        <div className="grid grid-cols-2 gap-2">
          <Button size="lg" icon={<Camera aria-hidden />} onClick={() => camera.current?.click()} disabled={pages.length >= 6}>
            {t("camera")}
          </Button>
          <Button size="lg" variant="secondary" icon={<ImagePlus aria-hidden />} onClick={() => gallery.current?.click()} disabled={pages.length >= 6}>
            {t("gallery")}
          </Button>
        </div>
        <div className="flex flex-wrap gap-2 rounded-[var(--radius-md)] bg-cream p-3">
          <span className="w-full text-sm text-body">{t("demoNote")}</span>
          <Button size="compact" variant="ghost" icon={<Sparkles aria-hidden />} onClick={() => sample("clear")}>
            {t("sampleClear")}
          </Button>
          <Button size="compact" variant="ghost" icon={<TriangleAlert aria-hidden />} onClick={() => sample("blurry")}>
            {t("sampleBlurry")}
          </Button>
        </div>
        {problem && (
          <div role="alert" className="flex items-start gap-2 rounded-[var(--radius-md)] border border-warning-border bg-warning-bg p-3 text-ink">
            <RotateCcw aria-hidden className="mt-0.5 size-5 shrink-0 text-warning" />
            <span>
              <strong>{t("retake")}</strong> {problem}
            </span>
          </div>
        )}
        {pages.length > 0 && (
          <section aria-label={t("queue")}>
            <h3 className="mb-2 font-semibold text-navy">{t("queueN", { n: pages.length })}</h3>
            <ol className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {pages.map((p, i) => (
                <li key={p.id} className="relative overflow-hidden rounded-[var(--radius-md)] border border-line bg-cream">
                  {p.url ? (
                    // eslint-disable-next-line @next/next/no-img-element -- a local preview (blob:), never uploaded anywhere from here
                    <img src={p.url} alt={t("pageN", { n: i + 1 })} className="aspect-[3/4] w-full object-cover" />
                  ) : (
                    <div className="grid aspect-[3/4] place-items-center text-sm text-body">{t("pageN", { n: i + 1 })}</div>
                  )}
                  <button type="button" onClick={() => setPages((cur) => cur.filter((x) => x.id !== p.id))} className="absolute right-1 top-1 grid size-11 place-items-center rounded-full bg-surface/90 text-danger" aria-label={t("remove", { n: i + 1 })}>
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                </li>
              ))}
            </ol>
          </section>
        )}
        {error && (
          <p role="alert" className="font-medium text-danger">
            {error}
          </p>
        )}
        <Button block size="lg" icon={send.isPending ? <Loader2 aria-hidden className="animate-spin motion-reduce:animate-none" /> : <Send aria-hidden />} disabled={!pages.length || send.isPending} onClick={submit} className={cn(!pages.length && "opacity-60")}>
          {send.isPending ? t("sending") : t("send", { n: pages.length })}
        </Button>
        <p className="text-sm text-muted">{t("sendNote")}</p>
      </CardBody>
    </Card>
  );
}
