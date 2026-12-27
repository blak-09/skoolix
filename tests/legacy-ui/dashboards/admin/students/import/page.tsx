"use client";

import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileUp,
  TriangleAlert,
  Upload,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRef, useState, type DragEvent } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { LoadingCard, SuccessState } from "@/components/ui/feedback";
import { Checkbox } from "@/components/ui/field";
import { QueryView } from "@/components/ui/query-view";
import { StatTile } from "@/components/ui/stat-tile";
import { toast } from "@/components/ui/toast";
import {
  ApiError,
  importStudents,
  previewStudentImport,
  type Group,
  type ImportPreview,
  type ImportResult,
} from "@/lib/api";
import { useAdminStudents, useApiMutation } from "@/lib/api/hooks";
import { cn } from "@/lib/cn";
import { csvCell, downloadText } from "@/lib/csv-export";

const MAX_BYTES = 1_000_000;

/** Admin: import students from a CSV file. Check every row first; import only the good ones, together. */
export default function ImportStudentsPage() {
  const t = useTranslations("admin.import");
  const q = useAdminStudents();
  return (
    <>
      <PageHeader
        title={t("title")}
        intro={t("intro")}
        back={
          <Link
            href="/admin/students"
            className={cn(
              buttonVariants({ variant: "ghost", size: "compact" }),
              "-ml-3 mb-2",
            )}
          >
            <ArrowLeft aria-hidden />
            {t("back")}
          </Link>
        }
      />
      <QueryView
        query={q}
        isEmpty={() => false}
        empty={{ title: "" }}
        loading={<LoadingCard lines={6} />}
      >
        {(d) => (
          <Wizard
            groups={d.groups}
            sampleExisting={d.rows[0]?.student.admissionNo ?? "S-1001"}
          />
        )}
      </QueryView>
    </>
  );
}

type Step = "upload" | "check" | "done";

function Wizard({
  groups,
  sampleExisting,
}: {
  groups: Group[];
  sampleExisting: string;
}) {
  const t = useTranslations("admin.import");
  const [step, setStep] = useState<Step>("upload");
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [createMissing, setCreateMissing] = useState(false);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [checking, setChecking] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const run = useApiMutation(importStudents);

  async function check(f: { name: string; text: string }, create: boolean) {
    setChecking(true);
    try {
      const p = await previewStudentImport(f.text, create);
      setPreview(p);
      setStep("check");
    } catch (e) {
      toast(
        t(e instanceof ApiError && e.code === "offline" ? "offline" : "failed"),
        { tone: "warning" },
      );
    } finally {
      setChecking(false);
    }
  }

  async function takeFile(f: File | undefined) {
    if (!f) return;
    setFileError(null);
    if (!/\.csv$/i.test(f.name)) return setFileError(t("errors.type"));
    if (f.size > MAX_BYTES) return setFileError(t("errors.size"));
    const loaded = { name: f.name, text: await f.text() };
    setFile(loaded);
    void check(loaded, createMissing);
  }

  function loadSample() {
    const loaded = {
      name: t("sampleName"),
      text: sampleCsv(groups, sampleExisting),
    };
    setFile(loaded);
    void check(loaded, createMissing);
  }

  function toggleCreate(v: boolean) {
    setCreateMissing(v);
    if (file) void check(file, v);
  }

  function doImport() {
    if (!file) return;
    run.mutate([file.text, createMissing], {
      onSuccess: (r) => {
        setResult(r);
        setStep("done");
      },
      onError: (e) =>
        toast(
          t(
            e instanceof ApiError && e.code === "offline"
              ? "offline"
              : "failed",
          ),
          { tone: "warning" },
        ),
    });
  }

  function reset() {
    setStep("upload");
    setFile(null);
    setPreview(null);
    setResult(null);
  }

  return (
    <div className="space-y-5">
      <ol aria-label={t("steps")} className="flex flex-wrap gap-2">
        {(["upload", "check", "done"] as const).map((s, i) => (
          <li key={s}>
            <Badge
              tone={step === s ? "brand" : "neutral"}
              className={cn(step === s && "ring-2 ring-brand-300")}
            >
              <span aria-current={step === s ? "step" : undefined}>
                {i + 1}. {t(`step.${s}`)}
              </span>
            </Badge>
          </li>
        ))}
      </ol>

      {step === "upload" && (
        <UploadStep
          checking={checking}
          error={fileError}
          onFile={takeFile}
          onSample={loadSample}
          onTemplate={() =>
            downloadText("students-template.csv", templateCsv(groups))
          }
        />
      )}
      {step === "check" && preview && file && (
        <CheckStep
          preview={preview}
          fileName={file.name}
          createMissing={createMissing}
          onCreateMissing={toggleCreate}
          busy={checking}
          importing={run.isPending}
          onImport={doImport}
          onBack={reset}
        />
      )}
      {step === "done" && result && (
        <SuccessState
          title={t("done.title", { n: result.added })}
          body={
            <>
              {result.groupsCreated > 0 && (
                <span className="block">
                  {t("done.groups", { n: result.groupsCreated })}
                </span>
              )}
              {result.skipped > 0 && (
                <span className="block">
                  {t("done.skipped", { n: result.skipped })}
                </span>
              )}
              <span className="block">{t("done.next")}</span>
            </>
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link
                href="/admin/students"
                className={buttonVariants({ variant: "primary" })}
              >
                {t("done.see")}
              </Link>
              <Link
                href="/admin/letter"
                className={buttonVariants({ variant: "secondary" })}
              >
                {t("done.letter")}
              </Link>
              <Button variant="ghost" onClick={reset}>
                {t("done.another")}
              </Button>
            </div>
          }
        />
      )}
    </div>
  );
}

function UploadStep({
  checking,
  error,
  onFile,
  onSample,
  onTemplate,
}: {
  checking: boolean;
  error: string | null;
  onFile: (f: File | undefined) => void;
  onSample: () => void;
  onTemplate: () => void;
}) {
  const t = useTranslations("admin.import");
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    onFile(e.dataTransfer.files[0]);
  };
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
      <Card>
        <CardBody>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={drop}
            className={cn(
              "grid place-items-center gap-3 rounded-[var(--radius-lg)] border-2 border-dashed border-line-strong bg-cream/50 px-4 py-10 text-center transition-colors",
              over && "border-brand-600 bg-brand-50",
            )}
          >
            <FileSpreadsheet className="size-10 text-brand-700" aria-hidden />
            <p className="font-semibold text-navy">{t("dropTitle")}</p>
            <p className="max-w-sm text-body">{t("dropBody")}</p>
            <input
              ref={input}
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              tabIndex={-1}
              aria-hidden
              onChange={(e) => onFile(e.target.files?.[0])}
            />
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                icon={<Upload aria-hidden />}
                loading={checking}
                onClick={() => input.current?.click()}
              >
                {t("choose")}
              </Button>
              <Button
                variant="secondary"
                disabled={checking}
                onClick={onSample}
              >
                {t("sample")}
              </Button>
            </div>
            {error && (
              <p
                role="alert"
                className="flex items-center gap-1.5 font-medium text-danger"
              >
                <TriangleAlert className="size-4" aria-hidden />
                {error}
              </p>
            )}
          </div>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title={t("columnsTitle")} level={2} />
        <CardBody className="space-y-3">
          <ul className="space-y-1.5 text-body">
            <li>
              <code className="font-semibold text-ink">admission_no</code> ·{" "}
              {t("col.admission")}
            </li>
            <li>
              <code className="font-semibold text-ink">student_name</code> ·{" "}
              {t("col.name")}
            </li>
            <li>
              <code className="font-semibold text-ink">class</code> ·{" "}
              {t("col.class")}
            </li>
            <li>
              <code className="font-semibold text-ink">roll_no</code> ·{" "}
              {t("col.roll")}
            </li>
          </ul>
          <p className="text-sm text-muted">{t("columnsNote")}</p>
          <Button
            variant="secondary"
            size="compact"
            icon={<Download aria-hidden />}
            onClick={onTemplate}
          >
            {t("template")}
          </Button>
        </CardBody>
      </Card>
    </div>
  );
}

function CheckStep({
  preview,
  fileName,
  createMissing,
  onCreateMissing,
  busy,
  importing,
  onImport,
  onBack,
}: {
  preview: ImportPreview;
  fileName: string;
  createMissing: boolean;
  onCreateMissing: (v: boolean) => void;
  busy: boolean;
  importing: boolean;
  onImport: () => void;
  onBack: () => void;
}) {
  const t = useTranslations("admin.import");
  const reason = (code: string) => {
    const k = `reasons.${code.replace(/^csv\./, "")}`;
    return t.has(k) ? t(k) : code;
  };

  if (preview.fatal) {
    return (
      <Card className="border-l-4 border-l-danger">
        <CardHeader
          title={t("fatalTitle")}
          description={reason(preview.fatal)}
        />
        <CardBody>
          <Button variant="secondary" onClick={onBack}>
            {t("tryAnother")}
          </Button>
        </CardBody>
      </Card>
    );
  }

  const downloadErrors = () => {
    const lines = [["line", "admission_no", "problem"].join(",")];
    for (const p of preview.problems)
      lines.push(
        [String(p.line), p.admissionNo, p.reasons.map(reason).join("; ")]
          .map(csvCell)
          .join(","),
      );
    for (const a of preview.alreadyInSystem)
      lines.push(
        [String(a.line), a.admissionNo, t("alreadyReason")]
          .map(csvCell)
          .join(","),
      );
    downloadText("import-problems.csv", lines.join("\r\n"));
  };

  return (
    <div className="space-y-5">
      <p className="text-body">
        {t("checked", { file: fileName, n: preview.totalRows })}
      </p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label={t("ready")}
          value={preview.ready.length}
          tone="success"
          icon={<CheckCircle2 aria-hidden />}
        />
        <StatTile
          label={t("problems")}
          value={preview.problems.length}
          tone={preview.problems.length ? "warning" : "default"}
          icon={<TriangleAlert aria-hidden />}
        />
        <StatTile label={t("already")} value={preview.alreadyInSystem.length} />
        <StatTile
          label={t("missingGroups")}
          value={preview.missingGroups.length}
        />
      </div>

      {preview.missingGroups.length > 0 && (
        <Card>
          <CardHeader
            title={t("missingTitle")}
            description={t("missingBody", {
              list: preview.missingGroups.join(", "),
            })}
          />
          <CardBody>
            <Checkbox
              checked={createMissing}
              disabled={busy}
              onChange={(e) => onCreateMissing(e.target.checked)}
              label={t("createMissing")}
              description={t("createMissingHint")}
            />
          </CardBody>
        </Card>
      )}

      {(preview.problems.length > 0 || preview.alreadyInSystem.length > 0) && (
        <Card>
          <CardHeader
            title={t("problemsTitle")}
            description={t("problemsBody")}
            action={
              <Button
                variant="secondary"
                size="compact"
                icon={<Download aria-hidden />}
                onClick={downloadErrors}
              >
                {t("downloadErrors")}
              </Button>
            }
          />
          <div className="overflow-x-auto border-t border-line">
            <table className="w-full min-w-[20rem] text-left">
              <caption className="sr-only">{t("problemsTitle")}</caption>
              <thead className="bg-cream/60 text-sm text-body">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    {t("line")}
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    {t("admission")}
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    {t("problem")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {preview.problems.map((p) => (
                  <tr key={`p${p.line}`}>
                    <td className="px-4 py-2.5 tabular-nums text-ink">
                      {p.line}
                    </td>
                    <td className="px-4 py-2.5 text-ink">
                      {p.admissionNo || "—"}
                    </td>
                    <td className="px-4 py-2.5 text-danger">
                      {p.reasons.map(reason).join(" · ")}
                    </td>
                  </tr>
                ))}
                {preview.alreadyInSystem.map((a) => (
                  <tr key={`a${a.line}`}>
                    <td className="px-4 py-2.5 tabular-nums text-ink">
                      {a.line}
                    </td>
                    <td className="px-4 py-2.5 text-ink">{a.admissionNo}</td>
                    <td className="px-4 py-2.5 text-body">
                      {t("alreadyReason")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {preview.ready.length > 0 && (
        <Card>
          <CardHeader title={t("readyTitle")} description={t("readyBody")} />
          <ul className="divide-y divide-line border-t border-line">
            {preview.ready.slice(0, 6).map((r) => (
              <li
                key={r.line}
                className="flex flex-wrap justify-between gap-2 px-5 py-2.5"
              >
                <span className="font-semibold text-ink">{r.name}</span>
                <span className="text-body">
                  {r.admissionNo} · {r.groupName}
                </span>
              </li>
            ))}
          </ul>
          {preview.ready.length > 6 && (
            <p className="border-t border-line px-5 py-2.5 text-sm text-muted">
              {t("andMore", { n: preview.ready.length - 6 })}
            </p>
          )}
        </Card>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button
          icon={<FileUp aria-hidden />}
          disabled={preview.ready.length === 0 || busy}
          loading={importing}
          onClick={onImport}
        >
          {t("importN", { n: preview.ready.length })}
        </Button>
        <Button variant="ghost" onClick={onBack}>
          {t("tryAnother")}
        </Button>
      </div>
      <p className="text-sm text-muted">{t("nothingHalf")}</p>
    </div>
  );
}

/** A small file with the right columns, using this organisation's own class names. */
function templateCsv(groups: Group[]) {
  const g = groups[0]?.name ?? "8 B";
  return [
    "admission_no,student_name,class,roll_no",
    `A-1001,Student name,${csvCell(g)},1`,
  ].join("\r\n");
}

/** SAMPLE DATA ONLY: a file with good rows and a few typical mistakes, to show the checks. */
function sampleCsv(groups: Group[], existing: string) {
  const a = csvCell(groups[0]?.name ?? "6 A");
  const b = csvCell(groups[Math.min(3, groups.length - 1)]?.name ?? "7 B");
  const unknown = groups[0]?.kind === "batch" ? "Class 11 Physics" : "11 C";
  return [
    "Admission No,Student Name,Class,Roll No",
    `N-501,Riya Sen,${a},`,
    `N-502,Kabir Das,${a},`,
    `N-503,Tanvi Joshi,${b},`,
    `N-504,Arjun Malhotra,${b},`,
    `N-505,,${a},`,
    `N-506,Dev Rao,${unknown},`,
    `N-507,Tara Bose,${a},`,
    `N-507,Tara Bose,${a},`,
    `${existing},Old Record,${a},`,
  ].join("\r\n");
}
