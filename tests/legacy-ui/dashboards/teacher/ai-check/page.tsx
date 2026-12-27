"use client";

import {
  Camera,
  CheckCircle2,
  ImagePlus,
  Lock,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { LoadingCard } from "@/components/ui/feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { Stepper } from "@/components/ui/stepper";
import type { CheckError } from "@/lib/ai/run";
import type { CheckKind, CheckResult } from "@/lib/ai/schema";
import { LIVE_ACCEPT, shrinkPhoto } from "@/lib/ai/shrink";
import { cn } from "@/lib/cn";
import { checkPhoto } from "@/lib/photo-quality";

interface Row {
  id: number;
  no: string;
  answer: string;
  marks: string;
}
interface Photo {
  id: number;
  url: string;
  blob: Blob;
}
const CODE_KEY = "skoolix-ai-pilot-code";
const SUBJECTS = ["maths", "science"] as const;
let nextId = 1;
const newRow = (n: number): Row => ({
  id: nextId++,
  no: String(n),
  answer: "",
  marks: "1",
});

/**
 * Live AI check (pilot): the teacher types the answer key, photographs one copy and gets a real AI check.
 * Homework: AI may mark it "checked with AI help" when confident, else it goes to the teacher.
 * Test: AI only suggests marks; nothing is final until the teacher approves (rule 1).
 * Photos are read on our server and not stored.
 */
export default function LiveAiCheckPage() {
  const t = useTranslations("teacher.live");
  const [live, setLive] = useState<boolean | null>(null);
  useEffect(() => {
    fetch("/api/ai/check", { cache: "no-store" })
      .then((r) => r.json())
      .then((j: { live?: boolean }) => setLive(Boolean(j.live)))
      .catch(() => setLive(false));
  }, []);

  return (
    <>
      <PageHeader
        title={t("title")}
        intro={t("intro")}
        action={
          <Badge tone="brand" icon={Sparkles}>
            {t("pilot")}
          </Badge>
        }
      />
      {live === null ? (
        <LoadingCard lines={4} />
      ) : !live ? (
        <Card>
          <CardBody className="flex items-start gap-3">
            <Lock className="mt-0.5 size-5 shrink-0 text-muted" aria-hidden />
            <div>
              <p className="font-semibold text-navy">{t("offTitle")}</p>
              <p className="mt-1 text-body">{t("offBody")}</p>
            </div>
          </CardBody>
        </Card>
      ) : (
        <Checker />
      )}
    </>
  );
}

function Checker() {
  const t = useTranslations("teacher.live");
  const ts = useTranslations("subjects");
  const [kind, setKind] = useState<CheckKind>("homework");
  const [subject, setSubject] = useState<(typeof SUBJECTS)[number]>("maths");
  const [rows, setRows] = useState<Row[]>(() => [
    newRow(1),
    newRow(2),
    newRow(3),
  ]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [photoMsg, setPhotoMsg] = useState<string | null>(null);
  // Checker only mounts in the browser (after the live check), so sessionStorage is there.
  const [code, setCode] = useState(() =>
    typeof window === "undefined"
      ? ""
      : (sessionStorage.getItem(CODE_KEY) ?? ""),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<CheckError | "offline" | "form" | null>(
    null,
  );
  const [result, setResult] = useState<CheckResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(
    () => () => photos.forEach((p) => URL.revokeObjectURL(p.url)),
    [photos],
  );

  const keyValid =
    rows.length > 0 &&
    rows.every(
      (r) =>
        r.no.trim() &&
        r.answer.trim() &&
        Number(r.marks) > 0 &&
        Number(r.marks) <= 100,
    );

  async function addFiles(files: FileList | null) {
    setPhotoMsg(null);
    if (!files) return;
    const room = 4 - photos.length;
    const list = Array.from(files).slice(0, Math.max(0, room));
    if (files.length > room) setPhotoMsg(t("tooManyPages"));
    for (const f of list) {
      if (
        !LIVE_ACCEPT.split(",").includes(f.type) ||
        f.size > 15 * 1024 * 1024
      ) {
        setPhotoMsg(t("wrongType"));
        continue;
      }
      try {
        // Quality gate first: a bad photo is retaken now and costs nothing (CLAUDE.md 7.4).
        const q = await checkPhoto(f);
        if (q.blurry || q.dark || q.cropped) {
          setPhotoMsg(
            q.blurry ? t("blurry") : q.dark ? t("dark") : t("cropped"),
          );
          continue;
        }
        const blob = await shrinkPhoto(f);
        setPhotos((p) => [
          ...p,
          { id: nextId++, url: URL.createObjectURL(blob), blob },
        ]);
      } catch {
        setPhotoMsg(t("wrongType"));
      }
    }
  }

  async function run() {
    setError(null);
    setResult(null);
    if (!keyValid || photos.length === 0 || code.trim().length < 8) {
      setError("form");
      return;
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setError("offline");
      return;
    }
    sessionStorage.setItem(CODE_KEY, code.trim());
    const form = new FormData();
    form.set("pilotCode", code.trim());
    form.set(
      "request",
      JSON.stringify({
        kind,
        subject: ts(subject),
        locale: document.documentElement.lang === "hi" ? "hi" : "en",
        key: rows.map((r) => ({
          no: r.no.trim(),
          answer: r.answer.trim(),
          marks: Number(r.marks),
        })),
      }),
    );
    photos.forEach((p, i) => form.append("page", p.blob, `page-${i + 1}.jpg`));
    setBusy(true);
    try {
      const res = await fetch("/api/ai/check", { method: "POST", body: form });
      const json = await res.json();
      if (!res.ok) setError((json.error as CheckError) ?? "ai_unavailable");
      else setResult(json as CheckResult);
    } catch {
      setError(navigator.onLine ? "ai_unavailable" : "offline");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5">
      <Card>
        <CardHeader title={t("step1")} />
        <CardBody className="grid gap-4">
          <Segmented<CheckKind>
            label={t("kindLabel")}
            value={kind}
            onChange={(v) => {
              setKind(v);
              setResult(null);
            }}
            options={[
              { value: "homework", label: t("homework") },
              { value: "test", label: t("test") },
            ]}
          />
          <p className="text-body">
            {kind === "homework" ? t("homeworkRule") : t("testRule")}
          </p>
          <Field label={t("subject")} hint={t("subjectHint")}>
            <Select
              value={subject}
              onChange={(e) =>
                setSubject(e.target.value as (typeof SUBJECTS)[number])
              }
            >
              {SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {ts(s)}
                </option>
              ))}
            </Select>
          </Field>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title={t("step2")} description={t("keyHint")} />
        <CardBody>
          <ol className="grid gap-3">
            {rows.map((r, i) => (
              <li
                key={r.id}
                className="grid grid-cols-[4.5rem_1fr_5rem_auto] items-end gap-2"
              >
                <Field label={t("qNo")} mark={false}>
                  <Input
                    value={r.no}
                    maxLength={8}
                    onChange={(e) =>
                      setRows((rs) =>
                        rs.map((x) =>
                          x.id === r.id ? { ...x, no: e.target.value } : x,
                        ),
                      )
                    }
                  />
                </Field>
                <Field label={t("answer")} mark={false}>
                  <Input
                    value={r.answer}
                    maxLength={500}
                    placeholder={t("answerPlaceholder")}
                    onChange={(e) =>
                      setRows((rs) =>
                        rs.map((x) =>
                          x.id === r.id ? { ...x, answer: e.target.value } : x,
                        ),
                      )
                    }
                  />
                </Field>
                <Field label={t("marks")} mark={false}>
                  <Input
                    type="number"
                    inputMode="decimal"
                    min={0.5}
                    max={100}
                    step={0.5}
                    value={r.marks}
                    onChange={(e) =>
                      setRows((rs) =>
                        rs.map((x) =>
                          x.id === r.id ? { ...x, marks: e.target.value } : x,
                        ),
                      )
                    }
                  />
                </Field>
                <IconButton
                  variant="ghost"
                  label={t("removeQ", { n: r.no || i + 1 })}
                  disabled={rows.length === 1}
                  onClick={() =>
                    setRows((rs) => rs.filter((x) => x.id !== r.id))
                  }
                >
                  <Trash2 aria-hidden />
                </IconButton>
              </li>
            ))}
          </ol>
          <Button
            variant="secondary"
            className="mt-4"
            icon={<Plus aria-hidden />}
            disabled={rows.length >= 40}
            onClick={() => setRows((rs) => [...rs, newRow(rs.length + 1)])}
          >
            {t("addQ")}
          </Button>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title={t("step3")} description={t("photoHint")} />
        <CardBody className="grid gap-4">
          <input
            ref={fileRef}
            type="file"
            accept={LIVE_ACCEPT}
            capture="environment"
            multiple
            className="sr-only"
            aria-label={t("addPhoto")}
            onChange={(e) =>
              void addFiles(e.target.files).finally(() => (e.target.value = ""))
            }
          />
          {photos.length > 0 && (
            <ul className="flex flex-wrap gap-3">
              {photos.map((p, i) => (
                <li key={p.id} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element -- a local preview of the teacher's own photo */}
                  <img
                    src={p.url}
                    alt={t("pageN", { n: i + 1 })}
                    className="h-36 w-28 rounded-[var(--radius-md)] border border-line object-cover"
                  />
                  <IconButton
                    size="compact"
                    variant="secondary"
                    label={t("removePage", { n: i + 1 })}
                    className="absolute -right-2 -top-2"
                    onClick={() =>
                      setPhotos((ps) => ps.filter((x) => x.id !== p.id))
                    }
                  >
                    <Trash2 aria-hidden />
                  </IconButton>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              icon={
                photos.length ? (
                  <ImagePlus aria-hidden />
                ) : (
                  <Camera aria-hidden />
                )
              }
              disabled={photos.length >= 4}
              onClick={() => fileRef.current?.click()}
            >
              {photos.length ? t("addPage") : t("addPhoto")}
            </Button>
          </div>
          {photoMsg && (
            <p role="alert" className="flex items-start gap-2 text-warning">
              <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
              {photoMsg}
            </p>
          )}
          <p className="flex items-start gap-2 text-sm text-muted">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
            {t("notStored")}
          </p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title={t("step4")} />
        <CardBody className="grid gap-4">
          <Field label={t("code")} hint={t("codeHint")}>
            <Input
              type="password"
              autoComplete="off"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </Field>
          <Button
            variant="cta"
            size="lg"
            block
            loading={busy}
            icon={<Sparkles aria-hidden />}
            onClick={() => void run()}
          >
            {busy ? t("checking") : t("check")}
          </Button>
          {error && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-[var(--radius-md)] bg-danger-bg p-3 text-danger"
            >
              <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
              {t(`err.${error}`)}
            </p>
          )}
        </CardBody>
      </Card>

      {result && (
        <ResultCard
          key={`${result.model}-${result.total}-${result.costPaise}`}
          result={result}
        />
      )}
    </div>
  );
}

function ResultCard({ result }: { result: CheckResult }) {
  const t = useTranslations("teacher.live");
  const [marks, setMarks] = useState(() =>
    result.questions.map((q) => q.marks),
  );
  const [feedback, setFeedback] = useState(result.feedback);
  const [approved, setApproved] = useState(false);
  const total = marks.reduce((s, m) => s + m, 0);
  const test = result.kind === "test";
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);

  const status = test ? (approved ? "approved" : "suggested") : result.status;
  return (
    <div ref={ref} tabIndex={-1} className="focus:outline-none">
      <Card aria-labelledby="live-result">
        <CardHeader
          title={<span id="live-result">{t("resultTitle")}</span>}
          action={
            <Badge
              tone={
                status === "checked" || status === "approved"
                  ? "success"
                  : status === "needs_teacher"
                    ? "warning"
                    : "info"
              }
            >
              {t(`status.${status}`)}
            </Badge>
          }
        />
        <CardBody className="grid gap-4">
          <p className="font-display text-4xl font-bold text-navy">
            {total}
            <span className="text-xl text-muted"> / {result.max}</span>
          </p>
          <p className="text-body">
            {test
              ? approved
                ? t("testApproved")
                : t("testNote")
              : result.status === "checked"
                ? t("hwChecked")
                : t("hwToTeacher")}
          </p>
          {result.flags.length > 0 && (
            <ul className="grid gap-1">
              {result.flags.map((f) => (
                <li key={f} className="flex items-start gap-2 text-warning">
                  <TriangleAlert
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden
                  />
                  {t(`flag.${f}`)}
                </li>
              ))}
            </ul>
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] text-left">
              <caption className="sr-only">{t("tableCaption")}</caption>
              <thead>
                <tr className="border-b border-line text-sm text-muted">
                  <th scope="col" className="py-2 pr-2 font-semibold">
                    {t("qNo")}
                  </th>
                  <th scope="col" className="py-2 pr-2 font-semibold">
                    {t("wrote")}
                  </th>
                  <th scope="col" className="py-2 pr-2 font-semibold">
                    {t("verdictCol")}
                  </th>
                  <th scope="col" className="py-2 pr-2 font-semibold">
                    {t("marks")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {result.questions.map((q, i) => (
                  <tr key={q.no} className="border-b border-line align-top">
                    <th
                      scope="row"
                      className="py-3 pr-2 font-semibold text-navy"
                    >
                      {q.no}
                    </th>
                    <td className="py-3 pr-2">
                      <span className="block text-navy">
                        {q.studentWrote || "—"}
                      </span>
                      {q.reason && (
                        <span className="mt-1 block text-sm text-muted">
                          {q.reason}
                        </span>
                      )}
                      {q.confidence < 0.85 && (
                        <Badge tone="warning" className="mt-1">
                          {t("pleaseCheck")}
                        </Badge>
                      )}
                    </td>
                    <td
                      className={cn(
                        "py-3 pr-2 font-semibold",
                        q.verdict === "right"
                          ? "text-success"
                          : q.verdict === "partly"
                            ? "text-warning"
                            : "text-danger",
                      )}
                    >
                      {t(`verdict.${q.verdict}`)}
                    </td>
                    <td className="py-3 pr-2">
                      {test && !approved ? (
                        <Stepper
                          label={t("marksFor", { n: q.no })}
                          value={marks[i]}
                          max={q.max}
                          onChange={(v) =>
                            setMarks((ms) =>
                              ms.map((m, j) => (j === i ? v : m)),
                            )
                          }
                        />
                      ) : (
                        <span className="tabular">
                          {marks[i]}/{q.max}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Field label={t("feedback")} hint={t("feedbackHint")}>
            <Textarea
              rows={3}
              value={feedback}
              maxLength={600}
              onChange={(e) => setFeedback(e.target.value)}
            />
          </Field>
          {test && !approved && (
            <Button
              variant="primary"
              size="lg"
              icon={<CheckCircle2 aria-hidden />}
              onClick={() => setApproved(true)}
            >
              {t("approve")}
            </Button>
          )}
          <p className="text-sm text-muted">
            {t("meta", {
              cost: (result.costPaise / 100).toFixed(2),
              confidence: Math.round(result.confidence * 100),
            })}{" "}
            {t("notSavedYet")}
          </p>
        </CardBody>
      </Card>
    </div>
  );
}
