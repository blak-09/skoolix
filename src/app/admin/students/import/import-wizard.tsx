"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import type { ImportReport } from "@/lib/csv/students";
import { SubmitButton, buttonClass } from "@/components/ui/form";
import { commitImport, previewImport } from "../../actions";

type Preview = { report: ImportReport; csv: string; createMissingGroups: boolean };
type Done = { imported: number; skipped: number; problems: number; groupsCreated: number };

/**
 * Step 1: choose the file and check it (nothing is saved).
 * Step 2: read the report, then confirm. Saving is all-or-nothing.
 */
export function ImportWizard() {
  const t = useTranslations("csv");
  const [preview, previewAction] = useActionState(previewImport, {});
  const [commit, commitAction] = useActionState(commitImport, {});
  const p = preview.ok ? (preview.data as Preview) : null;
  const done = commit.ok ? (commit.data as { done: Done }).done : null;

  if (done) {
    return (
      <div role="status" className="rounded-xl border border-success/30 bg-success-bg p-5 text-success">
        <p className="text-lg font-semibold">{t("doneTitle")}</p>
        <ul className="mt-2 list-disc pl-6 text-base">
          <li>{t("doneImported", { n: done.imported })}</li>
          {done.groupsCreated > 0 && <li>{t("doneGroups", { n: done.groupsCreated })}</li>}
          {done.skipped > 0 && <li>{t("doneSkipped", { n: done.skipped })}</li>}
          {done.problems > 0 && <li>{t("doneProblems", { n: done.problems })}</li>}
        </ul>
        <Link href="/admin/students" className={`${buttonClass("primary")} mt-4`}>
          {t("seeStudents")}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <form action={previewAction} className="space-y-4 rounded-xl border border-line bg-paper p-5">
        {preview.message && !preview.ok && (
          <p role="alert" className="rounded-lg bg-danger-bg px-4 py-3 text-base text-danger">
            {t(preview.message.replace(/^(csv|errors)\./, "") as never)}
          </p>
        )}
        <div className="space-y-1">
          <label htmlFor="csv-file" className="block text-base font-medium">
            {t("file")}
          </label>
          <input id="csv-file" name="file" type="file" accept=".csv,text/csv" required aria-describedby="csv-hint" className="block min-h-11 w-full text-base" />
          <p id="csv-hint" className="text-sm text-muted">
            {t("fileHint")}
          </p>
        </div>
        <label className="flex min-h-11 items-center gap-3 text-base">
          <input type="checkbox" name="createMissingGroups" className="h-5 w-5" defaultChecked={p?.createMissingGroups} />
          {t("createMissing")}
        </label>
        <SubmitButton variant="secondary">{t("check")}</SubmitButton>
      </form>

      {p && (
        <section aria-labelledby="report-title" className="space-y-4 rounded-xl border border-line bg-paper p-5">
          <h2 id="report-title" className="text-lg font-semibold">
            {t("reportTitle")}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-3">
            <li className="rounded-lg bg-success-bg p-3 text-success">
              <span className="block text-2xl font-bold">{p.report.ready.length}</span>
              {t("ready")}
            </li>
            <li className="rounded-lg bg-danger-bg p-3 text-danger">
              <span className="block text-2xl font-bold">{p.report.problems.length}</span>
              {t("problems")}
            </li>
            <li className="rounded-lg bg-cream p-3 text-ink">
              <span className="block text-2xl font-bold">{p.report.alreadyInSystem.length}</span>
              {t("already")}
            </li>
          </ul>

          {p.report.missingGroups.length > 0 && (
            <p className="text-base">
              {p.createMissingGroups ? t("willCreate") : t("missingGroups")} <strong>{p.report.missingGroups.join(", ")}</strong>
            </p>
          )}

          {p.report.problems.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-base">
                <caption className="mb-2 text-left font-semibold text-danger">{t("problemsTable")}</caption>
                <thead className="text-sm text-muted">
                  <tr>
                    <th scope="col" className="py-1 pr-4">{t("line")}</th>
                    <th scope="col" className="py-1 pr-4">{t("admissionNo")}</th>
                    <th scope="col" className="py-1">{t("why")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {p.report.problems.slice(0, 200).map((pr) => (
                    <tr key={pr.line}>
                      <td className="py-1 pr-4 font-mono">{pr.line}</td>
                      <td className="py-1 pr-4 font-mono">{pr.admissionNo || "—"}</td>
                      <td className="py-1">{pr.reasons.map((r) => t(r.replace(/^csv\./, "") as never)).join("; ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {p.report.alreadyInSystem.length > 0 && (
            <details className="text-base">
              <summary className="min-h-11 cursor-pointer py-2 font-medium">{t("alreadyList")}</summary>
              <p className="font-mono text-sm">{p.report.alreadyInSystem.map((a) => a.admissionNo).join(", ")}</p>
            </details>
          )}

          {p.report.ready.length > 0 ? (
            <form action={commitAction} className="space-y-4 border-t border-line pt-4">
              {commit.message && !commit.ok && (
                <p role="alert" className="rounded-lg bg-danger-bg px-4 py-3 text-base text-danger">
                  {t(commit.message.replace(/^(csv|errors)\./, "") as never)}
                </p>
              )}
              <textarea name="csv" defaultValue={p.csv} hidden readOnly />
              {p.createMissingGroups && <input type="hidden" name="createMissingGroups" value="on" />}
              {p.report.problems.length > 0 && (
                <label className="flex min-h-11 items-start gap-3 text-base">
                  <input type="checkbox" name="skipProblemRows" required className="mt-1 h-5 w-5" />
                  {t("skipConfirm", { n: p.report.problems.length })}
                </label>
              )}
              <SubmitButton>{t("importN", { n: p.report.ready.length })}</SubmitButton>
            </form>
          ) : (
            <p className="text-base text-muted">{t("nothingToImport")}</p>
          )}
        </section>
      )}
    </div>
  );
}
