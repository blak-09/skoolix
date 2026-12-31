import { getTranslations } from "next-intl/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { currentYearId, inArea } from "@/server/area";
import { commitStudentImport, previewStudentImport } from "@/server/data/import-students";
import { ImportPanel } from "./import-panel";
import { MAX_BYTES } from "@/server/csv/students";
import type { GroupRow, TeacherRow } from "@/server/data/admin";

async function preview(form: FormData) {
  "use server";
  const file = form.get("csv");
  if (!(file instanceof File) || !file.size || file.size > MAX_BYTES) throw new Error("invalid");
  const csv = await file.text();
  return inArea("admin", async (tx, {org}) => {
    const year = await currentYearId(tx, org.org_id);
    if (!year) throw new Error("no_year");
    const report = await previewStudentImport(tx, org.org_id, year, csv, {createMissingGroups:true});
    return {
      fatal: report.fatal, total: report.totalRows, ready: report.ready.length,
      duplicates: report.alreadyInSystem.length, invalid: report.problems.length,
      groups: report.missingGroups,
      issues: [...report.problems, ...report.alreadyInSystem.map(({line}) => ({line, reasons:["already enrolled"]}))]
        .sort((a,b) => a.line-b.line).slice(0,20).map(({line,reasons}) => ({line,reasons})),
    };
  });
}

async function update(form: FormData) {
  "use server";
  let count = 1;
  try {
    const kind = z.enum(["import","subject","assign"]).parse(form.get("kind"));
    const csv = form.get("csv");
    if (kind === "import" && (!(csv instanceof File) || !csv.size || csv.size > MAX_BYTES || !form.has("confirm")))
      throw new Error("invalid");
    const text = kind === "import" && csv instanceof File ? await csv.text() : "";
    await inArea("admin", async (tx, {org}) => {
      const year = await currentYearId(tx,org.org_id);
      if (!year) throw new Error("no_year");
      if (kind === "import") {
        const out = await commitStudentImport(tx,org.org_id,year,org.org_type,text,{createMissingGroups:true,skipProblemRows:false});
        if (out.report.alreadyInSystem.length || !out.imported) throw new Error("duplicate");
        count = out.imported;
      } else if (kind === "subject") {
        const subject = z.string().trim().min(1).max(60).parse(form.get("subject"));
        await tx.query("insert into public.subjects(org_id,name) values ($1,$2)",[org.org_id,subject]);
      } else {
        const [teacher,group,subject] = ["teacher","group","subject"].map(k=>z.uuid().parse(form.get(k)));
        const rows = await tx.query(
          `insert into public.teacher_assignments(org_id,teacher_id,group_id,subject_id)
           select $1,m.user_id,g.id,$4 from public.memberships m join public.groups g on g.org_id=m.org_id
           where m.org_id=$1 and m.user_id=$2 and m.role='teacher' and m.status='active'
           and g.id=$3 and g.academic_year_id=$5 returning id`,[org.org_id,teacher,group,subject,year]);
        if (!rows.length) throw new Error("invalid");
      }
    });
  } catch {
    redirect("/live/admin?error=1");
  }
  revalidatePath("/live/admin");
  redirect("/live/admin?saved="+count);
}

const field = "min-h-11 rounded-lg border border-line p-2";
const button = "min-h-11 rounded-lg bg-navy px-4 text-white";
export function StudentImport(){
  return <ImportPanel previewAction={preview} saveAction={update} />;
}

export async function SchoolSetup({groups,teachers,subjects}:{
  groups:GroupRow[]; teachers:TeacherRow[]; subjects:{id:string;name:string}[];
}) {
  const t = await getTranslations("live.setup");
  return <details className="rounded-xl border border-line bg-surface p-4">
    <summary className="cursor-pointer font-semibold">{t("title")}</summary>
    <ImportPanel previewAction={preview} saveAction={update} />
    <form action={update} className="mt-5 grid gap-3">
      <input name="kind" type="hidden" value="subject" />
      <input name="subject" className={field} maxLength={60} required placeholder={t("subject")} aria-label={t("subject")} />
      <button className={button}>{t("subject")}</button>
    </form>
    <form action={update} className="mt-5 grid gap-3">
      <input name="kind" type="hidden" value="assign" />
      <p>{t("access")}</p>
      <select name="teacher" required className={field} aria-label={t("teacher")}>
        <option value="">{t("teacher")}</option>
        {teachers.filter(r=>r.status==="active").map(r=><option key={r.user_id} value={r.user_id}>{r.name ?? r.email}</option>)}
      </select>
      <select name="group" required className={field} aria-label={t("group")}>
        <option value="">{t("group")}</option>
        {groups.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}
      </select>
      <select name="subject" required className={field} aria-label={t("choose")}>
        <option value="">{t("choose")}</option>
        {subjects.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}
      </select>
      <button className={button}>{t("assign")}</button>
    </form>
  </details>;
}
