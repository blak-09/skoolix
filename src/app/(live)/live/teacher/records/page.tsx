import {Meetings} from "@/components/live/meetings";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { inArea } from "@/server/area";
import { liveArea, asViewer } from "@/server/live";
import { myGroups, groupRoster } from "@/server/data/teacher";
import { activities, attendance, saveRecord } from "@/server/data/class-records";
import { Records } from "@/components/live/records";

const path = "/live/teacher/records";
async function save(form: FormData) {
  "use server";
  const group = String(form.get("group"));
  const day = String(form.get("day"));
  let outcome = "saved";
  try {
    await inArea("teacher", async (tx, ctx) => {
      const kind = String(form.get("kind"));
      if (kind === "attendance") {
        const rows = Array.from(form.entries()).filter(([key, val]) => key.startsWith("roll:") && val);
        if (!rows.length || rows.length > 500) throw new Error("invalid");
        for (const [key, status] of rows) {
          await saveRecord(tx, ctx.org.org_id, { group, day, kind, student: key.slice(5), status, note: "" });
        }
      } else {
        await saveRecord(tx, ctx.org.org_id, { group, day, kind, student: form.get("student"), status: "posted", note: form.get("note") });
      }
    });
    revalidatePath(path);
    revalidatePath("/live/parent");
    revalidatePath("/live/admin");
  } catch {
    outcome = "failed";
  }
  redirect(path + "?" + new URLSearchParams({ group, day, outcome }));
}

const field = "min-h-11 max-w-full rounded-lg border border-line bg-surface px-3";
const button = "min-h-11 rounded-lg bg-navy px-4 font-semibold text-white";
export default async function Register({ searchParams }: { searchParams: Promise<{group?: string; day?: string; outcome?: string;view?:string;failed?:string}> }) {
  const area = await liveArea("teacher");
  if (!area) return null;
  const t = await getTranslations("live.records");
  const query = await searchParams;
  const activity=activities.find(k=>k===query.view);
  const groups = await asViewer(area.viewer, tx => myGroups(tx, area.viewer.userId, area.org.org_id));
  const group = groups.find(g => g.group_id === query.group) ?? groups[0];
  if (!group) return <><h1 className="text-2xl font-bold">{t("title")}</h1><p>{t("noGroups")}</p></>;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const day = typeof query.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(query.day) &&
    Number.isFinite(Date.parse(query.day)) && new Date(query.day).toISOString().startsWith(query.day) ? query.day : today;
  const [students, marked] = await asViewer(area.viewer, tx => Promise.all([
    groupRoster(tx,group.group_id),
    tx.query<{student_id:string; status:string}>("select student_id,status from public.class_records where org_id=$1 and group_id=$2 and day=$3 and kind='attendance'",[area.org.org_id,group.group_id,day]),
  ]));
  return <div className="grid gap-5">
    <h1 className="text-3xl font-bold">{t("title")}</h1>
    {query.outcome && <p role="status">{t(query.outcome === "saved" ? "saved" : "failed")}</p>}
    <form className="flex flex-wrap gap-3">
      {activity && <input type="hidden" name="view" value={activity}/>}
      <select name="group" aria-label={t("group")} defaultValue={group.group_id} className={field}>
        {groups.map(g => <option value={g.group_id} key={g.group_id}>{g.group_name}</option>)}
      </select>
      <input type="date" name="day" defaultValue={day} aria-label={t("date")} className={field} required />
      <button className={button}>{t("show")}</button>
    </form>
    <form action={save} className="grid gap-3 rounded-xl bg-surface p-4" key={group.group_id+day}>
      <input type="hidden" name="group" value={group.group_id} />
      <input type="hidden" name="day" value={day} />
      <input type="hidden" name="kind" value="attendance" />
      <h2 className="text-xl font-semibold">{t("attendance")} · {group.group_name} · {day}</h2>
      {students.map(s => <label key={s.id} className="flex flex-wrap items-center justify-between gap-2">
        {s.roll_no} {s.full_name}
        <select name={"roll:"+s.id} className={field} defaultValue={marked.find(r=>r.student_id===s.id)?.status ?? ""}>
          <option value="">{t("skip")}</option>
          {attendance.map(k=><option key={k} value={k}>{t(k)}</option>)}
        </select>
      </label>)}
      <button className={button} disabled={day > today || !students.length}>{t("save")}</button>
    </form>
    {query.failed && <p role="alert">Unable to update this meeting request.</p>}
    {activity==="meeting" && <Meetings/>}
    <form id="activity" key={(activity||"post")+day+group.group_id} action={save} className="grid gap-3 rounded-xl bg-surface p-4">
      <input type="hidden" name="group" value={group.group_id} />
      <h2 className="text-xl font-semibold">{t("activity")}</h2>
      <select name="student" className={field} aria-label={t("student")} required>
        <option value="">{t("student")}</option>
        {students.map(s => <option key={s.id} value={s.id}>{s.roll_no} {s.full_name}</option>)}
      </select>
      <select defaultValue={activity} name="kind" className={field} aria-label={t("activity")}>{activities.map(k=><option value={k} key={k}>{t(k)}</option>)}</select>
      <input type="date" name="day" defaultValue={day} className={field} required aria-label={t("date")} />
      <label>{t("note")}<textarea name="note" className={field+" block w-full"} required maxLength={500} /></label>
      <button className={button}>{t("post")}</button>
    </form>
    <Records area={area} group={group.group_id} />
  </div>;
}
