"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useFormStatus } from "react-dom";

interface Preview {
  fatal: string | null;
  total: number;
  ready: number;
  duplicates: number;
  invalid: number;
  groups: string[];
  issues: {line: number; reasons: string[]}[];
}

function Commit() {
  const { pending } = useFormStatus();
  const t = useTranslations("live.setup");
  return <button disabled={pending} className="min-h-11 rounded-lg bg-navy px-4 text-white">
    {pending ? "Importing…" : t("import")}
  </button>;
}

const explain = (code: string) => code.replace(/^csv\./, "").replaceAll("_", " ");

export function ImportPanel({ previewAction, saveAction }: {
  previewAction: (form: FormData) => Promise<Preview>;
  saveAction: (form: FormData) => Promise<void>;
}) {
  const t = useTranslations("live.setup");
  const [result, setResult] = useState<Preview | null>(null);
  const [message, setMessage] = useState("");
  const revision = useRef(0);
  async function inspect(file?: File) {
    const current = ++revision.current;
    setResult(null);
    setMessage("");
    if (!file) return;
    if (!file.size || file.size > 1_000_000) return setMessage("Choose a non-empty CSV file up to 1 MB.");
    setMessage("Checking rows…");
    const form = new FormData();
    form.set("csv", file);
    try {
      const report = await previewAction(form);
      if (revision.current !== current) return;
      setMessage(report.fatal ? "Check your CSV file — " + explain(report.fatal) : "");
      if (!report.fatal) setResult(report);
    } catch {
      if (revision.current === current) setMessage("Preview failed. Check your file and school access.");
    }
  }
  return <form action={saveAction} className="mt-4 grid gap-3">
    <input name="kind" type="hidden" value="import" />
    <strong>{t("csv")}</strong>
    <code className="break-words">admission_no,student_name,class,roll_no</code>
    <input name="csv" type="file" accept=".csv,text/csv" required aria-label={t("csv")}
      onChange={event => inspect(event.currentTarget.files?.[0])} />
    <div role="status" className="grid gap-2">
      {message}
      {result && <>
        <p>Ready to import {result.ready} of {result.total} · Existing {result.duplicates} · Invalid {result.invalid}</p>
        {!!result.groups.length && <p>New classes · {result.groups.join(", ")}</p>}
        {!!result.issues.length && <>
          <p>Fix the file and select it again. Showing up to 20 issues.</p>
          <ul>{result.issues.map(i => <li key={i.line}>Row {i.line} · {i.reasons.map(explain).join(", ")}</li>)}</ul>
        </>}
      </>}
    </div>
    {result && result.ready > 0 && result.ready === result.total && <>
      <label><input name="confirm" type="checkbox" required /> {t("confirm")}</label>
      <Commit />
    </>}
  </form>;
}
