"use client";

import Image from "next/image";
import { Camera } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { LIVE_ACCEPT, shrinkPhoto } from "@/lib/ai/shrink";
import { checkPhoto } from "@/lib/photo-quality";
import { PdfError, pdfPages } from "@/lib/pdf-pages";

const ERRORS = ["pdf_unavailable", "pdf_busy", "pdf_invalid", "pdf_pages", "size", "not_allowed", "bad_file", "too_many_attempts", "rate_limited", "sign_in"] as const;

/**
 * Pick 1 to 6 page photos, check them on the phone (blurry, dark, cropped: retake at once,
 * no AI cost), shrink them, and hand them in. The AI check then starts on its own.
 */
export function CopyUpload({ preview=false, kind, workId, studentId, label, variant = "cta" }: { preview?:boolean; kind: "homework" | "test"; workId: string; studentId: string; label: string; variant?: "cta" | "secondary" }) {
  const t = useTranslations("live.upload");
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const msgId = useId();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [prepared,setPrepared]=useState<{form:FormData;urls:string[]}|null>(null);
  useEffect(()=>()=>prepared?.urls.forEach(url=>URL.revokeObjectURL(url)),[prepared]);

  async function send(files: File[]) {
    setMsg(null);
    if (files.length === 0) return;
    if (files.length > 6) { if (input.current) input.current.value = ""; return setMsg(t("tooMany")); }
    setBusy(true);
    try {
      const form = new FormData();
      form.set(kind === "homework" ? "assignmentId" : "testId", workId);
      form.set("studentId", studentId);
      const pdf = files.find(f => f.type === "application/pdf" || /\.pdf$/i.test(f.name));
      if (pdf && files.length !== 1) return setMsg(t("err_pdf_pages"));
      if (pdf && pdf.size > 4194304) return setMsg(t("err_size"));
      if (pdf) {
        try {
          const pages = await pdfPages(pdf);
          pages.forEach((page, i) => form.append("page", page, "page-" + (i + 1) + ".jpg"));
        } catch (error) {
          return setMsg(t(error instanceof PdfError ? `err_${error.code}` : "err_pdf_invalid"));
        }
      }
      else for (const [i, f] of files.entries()) {
        const q = await checkPhoto(f).catch(() => null);
        if (!q) return setMsg(t("unreadable", { n: i + 1 }));
        if (q.blurry || q.dark || q.cropped) return setMsg(t(q.blurry ? "blurry" : q.dark ? "dark" : "cropped", { n: i + 1 }));
        form.append("page", await shrinkPhoto(f), `page-${i + 1}.jpg`);
      }
      if(preview){
        const urls=form.getAll("page").map(file=>URL.createObjectURL(file as Blob));
        setPrepared({form,urls});
      }else await upload(form);
    } catch {
      setMsg(t("err_offline"));
    } finally {
      setBusy(false);
      if(input.current)input.current.value="";
    }
  }
  async function upload(form:FormData){
    setMsg(null);
    setBusy(true);
    try{
      const res = await fetch(`/api/copies/${kind === "homework" ? "homework" : "test"}`, { method: "POST", body: form });
      const body = (await res.json().catch(() => ({}))) as { error?: string; status?: string };
      if (!res.ok) {
        const e = ERRORS.find((x) => x === body.error) ?? "generic";
        return setMsg(t(`err_${e}`));
      }
      setPrepared(null);
      toast(body.status === "needs_teacher" ? t("sentTeacher") : t("sentChecking"), { tone: "success" });
      router.refresh();
    } catch {
      setMsg(t("err_offline"));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="grid gap-2">
      {prepared && <section className="grid gap-3" aria-label="Homework preview">
        <p>Check the page order and make sure each answer is readable before submitting.</p>
        <div className="flex snap-x gap-2 overflow-x-auto">{prepared.urls.map((url,i)=>
          <Image key={url} unoptimized src={url} alt={"Homework page "+(i+1)} width={280} height={380} className="h-auto max-w-full shrink-0 snap-start object-contain"/>
        )}</div>
        <Button type="button" loading={busy} onClick={()=>upload(prepared.form)}>Submit homework</Button>
        <Button type="button" variant="secondary" disabled={busy} onClick={()=>{setPrepared(null);setMsg(null);}}>Cancel upload</Button>
      </section>}
      <input ref={input} type="file" accept={LIVE_ACCEPT + ",application/pdf,.pdf"} multiple hidden onChange={(e) => send(Array.from(e.target.files ?? []))} />
      <Button type="button" variant={variant} disabled={!!prepared} icon={<Camera />} loading={busy} onClick={() => input.current?.click()} aria-describedby={msg ? msgId : undefined}>
        {busy ? t("sending") : label}
      </Button>
      <small className="text-muted">{t("pdfHint")}</small>
      {msg && (
        <p id={msgId} role="alert" className="rounded-[var(--radius-md)] bg-danger-bg p-2 text-base text-danger">
          {msg}
        </p>
      )}
    </div>
  );
}
