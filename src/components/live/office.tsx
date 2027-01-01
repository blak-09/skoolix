import {Submit} from "./submit";
import {decideTeacher} from "@/server/school-access";
import {getDb} from "@/server/db";
import {requireArea} from "@/server/area";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { inArea, currentYearId } from "@/server/area";
import { SchoolSetup } from "./school-setup";
import { type ParentRequestRow, listSubjects, listAssignments, listGroups, listTeachers, listStudents, listParentRequests } from "@/server/data/admin";
import { asViewer, type liveArea } from "@/server/live";

async function teacherDecision(queue:boolean,form:FormData){
  "use server";
  const area=await requireArea("admin");
  if(!area) redirect("/login");
  try{
    await (await getDb()).asSystem(tx=>decideTeacher(tx,area.viewer.userId,area.org.org_id,form));
  }catch{redirect(queue?"/live/admin?view=requests&error=1":"/live/admin?error=1");}
  revalidatePath("/live/admin");
  redirect(queue?"/live/admin?view=requests&updated=teacher":"/live/admin#school-tools");
}

async function decide(role: "admin", queue:boolean, form: FormData) {
  "use server";
  z.literal("admin").parse(role);
  try {
    const id = z.uuid().parse(form.get("id"));
    const decision = z.enum(["approved","rejected"]).parse(form.get("decision"));
    const reason = String(form.get("reason") ?? "").trim().slice(0,250);
    await inArea(role,async(tx,{org})=>{
      const [request] = await tx.query(`select id from public.parent_links where id=$1 and org_id=$2 and status='pending'
        and ($3::text='admin' or student_id in (select public.my_class_teacher_student_ids()))`,[id,org.org_id,role]);
      if (!request) throw new Error("not_allowed");
      await tx.query("select public.decide_parent_link($1,$2,$3)",[id,decision,reason]);
    });
  } catch {
    redirect(queue?"/live/admin?view=requests&error=1":"/live/admin?error=1");
  }
  revalidatePath("/live/admin");
  revalidatePath("/live/parent");
  revalidatePath("/live/teacher");
  redirect(queue?"/live/admin?view=requests&updated=family":"/live/admin");
}

export async function FamilyRequests({role, pending,queue=false}: {queue?:boolean;role: "admin"; pending: ParentRequestRow[]}) {
  if (!pending.length) return null;
  const t = await getTranslations("live.family");
  return <section className="mt-4 grid gap-3"><h2 className="text-xl font-bold">Family access requests ({pending.length})</h2>
    {pending.map(r=><form action={decide.bind(null,role,queue)} key={r.id} className="grid gap-2 rounded-xl border border-line bg-surface p-4">
      <strong>{t("verify")}</strong>
      <p>{r.parent_name} · {r.parent_email} · {r.relationship}</p>
      <p>{r.student_name} · {r.admission_no} · {r.group_name}</p>
      <input type="hidden" name="id" value={r.id} />
      <label>{t("reason")}<input name="reason" required pattern={".*\\S.*"} title="Enter a reason when declining access" maxLength={250} className="block min-h-11 w-full border border-line px-3" /></label>
      <div className="flex gap-3">
        <Submit className="min-h-11 rounded-lg border px-3" name="decision" value="rejected">{t("reject")}</Submit>
        <Submit className="min-h-11 rounded-lg bg-navy px-3 text-white" name="decision" value="approved" formNoValidate>{t("approve")}</Submit>
      </div>
    </form>)}
  </section>;
}

export async function Office({area,view}:{view?:string;area:NonNullable<Awaited<ReturnType<typeof liveArea>>>}) {
  const t=await getTranslations("live.family");
  const setup=await getTranslations("live.setup");
  const org=area.org.org_id;
  const data=await asViewer(area.viewer, async tx=>{
    const year=await currentYearId(tx,org);
    const [groups,students,teachers,subjects,assignments,results,applicants,pending,audit]=await Promise.all([
      year ? listGroups(tx,org,year) : [],
      !view && year ? listStudents(tx,org,year,{}) : [],
      !view ? listTeachers(tx,org) : [],
      listSubjects(tx,org),
      !view ? listAssignments(tx,org) : [],
      tx.query<{name:string; hw:number; tests:number}>(
        `select g.name,
           (select count(*)::int from public.homework_submissions s where s.group_id=g.id and s.status='checked' and s.checked_by is not null) as hw,
           (select count(*)::int from public.test_copies c where c.group_id=g.id and c.status='published' and c.approved_by is not null) as tests
         from public.groups g where g.org_id=$1 and g.academic_year_id=$2 order by g.name`,[org,year]),
      tx.query<{id:string;full_name:string|null;email:string}>("select * from public.teacher_requests_for_admin($1)",[org]),
      view==="reports"?[]:listParentRequests(tx,org),
      tx.query<{table_name:string; action:string}>(
        "select table_name, action from public.audit_log where org_id=$1 order by created_at desc limit 20",[org]),
    ]);
    return {groups,students,teachers,subjects,assignments,results,applicants,audit,
      history:pending.filter(r=>r.status!=="pending").sort((a,b)=>Number(new Date(b.decided_at??0))-Number(new Date(a.decided_at??0))),
      pending:pending.filter(r=>r.status==="pending"),
    };
  });
  return <div className="mt-6 grid min-w-0 gap-4 [&>details]:rounded-xl [&>details]:border [&>details]:border-line [&>details]:bg-white [&>details]:px-4 [&>details>summary]:cursor-pointer [&>details>summary]:py-4 [&>details>summary]:font-semibold [&>details>p]:border-t [&>details>p]:border-line [&>details>p]:py-3">
    {view!=="reports" && <>
    <h2 className="font-display text-2xl font-bold text-navy">Access requests</h2>
    {!data.applicants.length && <p className="text-muted">No pending teacher requests.</p>}
    {data.applicants.length>0 && <section className="grid gap-3">
      <h2 className="text-xl font-bold">Teacher requests ({data.applicants.length})</h2>
      {data.applicants.map(r=><form action={teacherDecision.bind(null,view==="requests")} key={r.id} className="grid gap-3 rounded-xl border border-line bg-surface p-4">
        <strong className="break-words">{r.full_name} · {r.email}</strong>
        <input type="hidden" name="request" value={r.id}/>
        {!data.groups.length && <p>Add a class in the directory before assigning a teacher.</p>}
        <label>Assigned class<select name="group" className="block min-h-11 w-full rounded-lg border" required defaultValue="">
          <option value="">Select class</option>{data.groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}
        </select></label>
        <label>Assigned subject<select name="subject" className="block min-h-11 w-full rounded-lg border" required defaultValue="">
          <option value="">Select subject</option>{data.subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
        </select></label>
        <label><input name="verified" type="checkbox" required/> I verified this teacher and their email.</label>
        <div className="flex gap-3">
          <Submit className="min-h-11 rounded-lg border px-3" name="decision" value="rejected" formNoValidate>Decline</Submit>
          <Submit className="min-h-11 rounded-lg bg-navy px-3 text-white" name="decision" value="approved">Add teacher</Submit>
        </div>
      </form>)}
    </section>}
    <div id="family-requests" className="scroll-mt-44">{data.pending.length ? <FamilyRequests queue={view==="requests"} role="admin" pending={data.pending} /> : <p className="text-muted">No pending parent requests.</p>}</div>
    {view==="requests" && <section className="rounded-xl border border-line bg-white p-4">
      <h2 className="text-lg font-bold">Recent family decisions</h2>
      {!data.history.length && <p>No decisions to show.</p>}
      <ul className="divide-y divide-line">
        {data.history.slice(0,30).map(r=><li key={r.id} className="py-3">
          <div className="flex flex-wrap justify-between gap-2"><strong>{r.student_name} · {r.group_name}</strong>
            <span className="rounded-full bg-navy-50 px-3 py-1 text-sm font-semibold capitalize">{r.status}</span></div>
          <p>{r.parent_name} · {r.relationship}</p>
          {r.decided_at && <time className="text-sm text-muted">{new Date(r.decided_at).toLocaleDateString("en-GB",{timeZone:"Asia/Kolkata"})}</time>}
          {r.decision_reason && <p>{r.decision_reason}</p>}
        </li>)}
      </ul>
    </section>}
    </>}
    {!view && <section id="subjects" className="scroll-mt-44">
      <h2 className="mb-3 font-display text-2xl font-bold text-navy">School management</h2>
      <SchoolSetup groups={data.groups} teachers={data.teachers} subjects={data.subjects} />
    </section>}
    {view!=="requests" && <details open={view==="reports"}><summary>{setup("results")}</summary>{!data.results.length && <p className="text-muted">No records yet.</p>}{data.results.map((r,i)=><p key={i}>{r.name} · {setup("hw")} {r.hw} · {setup("tests")} {r.tests}</p>)}
    </details>}
    {!view && <>
    <details><summary>{t("groups")}</summary>{!data.groups.length && <p className="text-muted">No records yet.</p>}{data.groups.map(r=><p key={r.id}>{r.name} · {r.class_teacher_name} · {r.students}</p>)}</details>
    <details><summary>{t("teachers")}</summary>{!data.teachers.length && <p className="text-muted">No records yet.</p>}{data.teachers.map(r=><p key={r.user_id}>{r.name ?? r.email} · {r.status}</p>)}</details>
    <details><summary>{setup("assign")}</summary>{!data.assignments.length && <p className="text-muted">No records yet.</p>}{data.assignments.map(r=><p key={r.id}>{r.teacher} · {r.group_name} · {r.subject}</p>)}</details>
    <details><summary>{t("students")}</summary>{!data.students.length && <p className="text-muted">No records yet.</p>}{data.students.map(r=><p key={r.id}>{r.group_name} · {r.admission_no} · {r.full_name}</p>)}</details>
    <details><summary>{t("audit")}</summary>{!data.audit.length && <p className="text-muted">No records yet.</p>}{data.audit.map((r,i)=><p key={i}>{r.table_name} · {r.action}</p>)}</details>
    </>}
  </div>;
}
