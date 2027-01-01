import {IssueCode} from "@/components/live/issue-code";
import {listSubjects} from "@/server/data/admin";
import {requireArea} from "@/server/area";
import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { LiveShell, NoAccess } from "@/components/live/live-shell";
import { currentYearId, inArea } from "@/server/area";
import { asViewer, liveArea } from "@/server/live";
import { listGroups, listTeachers, listPendingInvites } from "@/server/data/admin";
import { workEmail } from "@/lib/account-validation";
import { normaliseGroupName, classLevelOf } from "@/server/csv/students";
import { Records } from "@/components/live/records";

async function edit(form:FormData) {
  "use server";
  if(!await requireArea("admin")) redirect("/live");
  try {
    await inArea("admin",async(tx,{org,viewer})=>{
      const action=form.get("action");
      const orgId=org.org_id;
      const year=await currentYearId(tx,orgId);
      if(!year) throw new Error("year");
      if(action==="invite"){
        const email=workEmail.parse(form.get("email"));
        const result=await tx.query(`insert into public.invitations(org_id,role,email,invited_by)
          select $1,'teacher',$2,$3 where not exists(select 1 from public.memberships m join public.profiles p on p.id=m.user_id
          where m.org_id=$1 and m.role='teacher' and p.email=$2) returning id`,[orgId,email,viewer.userId]);
        if(!result.length) throw new Error("duplicate");
      }else if(action==="add-student"){
        const full=z.string().trim().min(2).max(120).parse(form.get("studentName"));
        const admission=z.string().trim().min(1).max(30).parse(form.get("admission"));
        const group=z.uuid().parse(form.get("group"));
        const roll=z.string().trim().max(10).parse(form.get("roll"));
        const [student]=await tx.query<{id:string}>("insert into public.students(org_id,admission_no,full_name,roll_no) values($1,$2,$3,$4) returning id",[orgId,admission,full,roll||null]);
        const added=await tx.query("insert into public.enrollments(org_id,student_id,academic_year_id,group_id) select $1,$2,$3,id from public.groups where org_id=$1 and academic_year_id=$3 and id=$4 returning id",[orgId,student.id,year,group]);
        if(!added.length)throw Error("invalid class");
      }else if(action==="group"){
        const name=normaliseGroupName(z.string().trim().min(1).max(60).parse(form.get("name")));
        await tx.query("insert into public.groups(org_id,academic_year_id,name,kind,class_level) values($1,$2,$3,$4,$5)",
          [orgId,year,name,org.org_type==="school"?"section":"batch",classLevelOf(name)]);
      }else if(action==="brand"){
        const name=z.string().trim().min(2).max(120).parse(form.get("name"));
        const color=z.string().regex(/^#[\da-f]{6}$/i).parse(form.get("color"));
        await tx.query("update public.organizations set name=$2,primary_color=$3 where id=$1",[orgId,name,color]);
      }else{
        const id=z.uuid().parse(form.get("id"));
        if(!form.has("confirm")) throw new Error("confirm");
        if(action==="teacher-status"){
          const status=z.enum(["active","disabled"]).parse(form.get("status"));
          const changed=await tx.query("update public.memberships set status=$3 where user_id=$1 and org_id=$2 and role='teacher' returning id",[id,orgId,status]);
          if(!changed.length)throw Error("staff");
        }else if(action==="teacher"){
          const teacher=z.uuid().parse(form.get("teacher"));
          const rows=await tx.query(`update public.groups g set class_teacher_id=$3 where g.id=$1 and g.org_id=$2 and g.academic_year_id=$4
            and exists(select 1 from public.memberships where org_id=$2 and user_id=$3 and role='teacher' and status='active') returning id`,[id,orgId,teacher,year]);
          if(!rows.length) throw new Error("invalid");
        }else if(action==="revoke"){
          const rows=await tx.query("update public.invitations set status='revoked' where org_id=$1 and id=$2 and status='pending' and role='teacher' returning id",[orgId,id]);
          if(!rows.length) throw new Error("invalid");
        }else if(action==="student"){
          const name=z.string().trim().min(1).max(120).parse(form.get("name"));
          const roll=z.string().trim().max(10).parse(form.get("roll"));
          const status=z.enum(["active","left"]).parse(form.get("status"));
          const rows=await tx.query("update public.students set full_name=$3,roll_no=$4,status=$5 where org_id=$1 and id=$2 returning id",[orgId,id,name,roll||null,status]);
          if(!rows.length) throw new Error("invalid");
        }else throw new Error("invalid");
      }
    });
  }catch{redirect("/live/directory?error=1");}
  redirect("/live/directory?saved=1");
}

const field="min-h-11 rounded-lg border border-line bg-surface px-3";
const button="min-h-11 rounded-lg bg-navy px-4 text-white";
const panel="mt-4 grid gap-3 rounded-xl border border-line bg-surface p-4";
const confirm=<label><input type="checkbox" name="confirm" required/> Confirm change</label>;

export default async function Directory({searchParams}:{searchParams:Promise<Record<string,string>>}) {
  const p=await searchParams;
  const admin=p.role!=="teacher";
  const area=await liveArea(admin?"admin":"teacher");
  if(!area) return <NoAccess/>;
  const org=area.org.org_id;
  const page=Math.max(0,Math.min(9999,Math.trunc(Number(p.page)||0)));
  const q=String(p.q??"").trim().slice(0,120);
  const group=z.uuid().safeParse(p.group).data??null;
  const status=admin && p.status==="left"?"left":"active";
  const sort=p.sort==="admission"?"admission":"name";
  const data=await asViewer(area.viewer,async tx=>{
    const year=await currentYearId(tx,org);
    if(!year) return null;
    const groups=await listGroups(tx,org,year);
    const students=await tx.query<{id:string;full_name:string;roll_no:string|null;admission_no:string;group_name:string}>(
      `select s.id,s.full_name,s.admission_no,s.roll_no,g.name as group_name from public.students s
       join public.enrollments e on e.student_id=s.id and e.org_id=s.org_id join public.groups g on g.id=e.group_id
       where s.org_id=$1 and e.academic_year_id=$2 and s.status=$3 and ($4::uuid is null or g.id=$4)
       and ($5::boolean or g.id in (select public.my_teacher_group_ids()))
       and position(lower($6) in lower(concat_ws(' ',s.full_name,s.admission_no)))>0
       order by case when $7='admission' then s.admission_no else s.full_name end,s.id limit 26 offset $8`,
      [org,year,status,group,admin,q,sort,page*25]);
    return {groups,students,subjects:admin?await listSubjects(tx,org):[],teachers:admin?await listTeachers(tx,org):[],invites:admin?await listPendingInvites(tx,org):[]};
  });
  if(!data) return <NoAccess/>;
  const params=new URLSearchParams({role:admin?"admin":"teacher",q,group:group??"",status,sort});
  return <LiveShell role={area.org.role} orgName={area.org.org_name} links={[{href:admin?"/live/admin":"/live/teacher",label:"Dashboard"}]}>
    <h1 className="text-3xl font-bold">School directory</h1>
    {admin && <Link href="/live/admin?view=import" className="inline-flex min-h-11 items-center font-semibold underline">Import students from CSV</Link>}
    {p.error && <p role="alert">Update failed. Check for duplicates and confirm access.</p>}
    {p.saved && <p role="status">Saved.</p>}
    {admin && <details className={panel} open={["branding","teachers","groups"].includes(p.view)}><summary>School, classes and staff</summary>
      <form action={edit} className={panel}>
        <label id="branding">School name <input className={field} name="name" defaultValue={area.org.org_name} required/></label>
        <label>School color <input type="color" name="color" defaultValue={area.org.primary_color}/></label>
        <button name="action" value="brand" className={button}>Save branding</button></form>
      <form action={edit} className={panel}>
        <label id="groups">Class or batch <input className={field} name="name" required maxLength={60}/></label>
        <button name="action" value="group" className={button}>Add class</button></form>
      <p>Share your school code and <Link className="underline" href="/live/admin#school-tools">approve teacher requests</Link> on the dashboard.</p>
      <h2 id="teachers" className="text-xl font-bold">Teachers</h2>
      <details><summary>Optional private invitation</summary>
      <form action={edit} className={panel}>
        <label>Teacher email <input type="email" className={field} name="email" required/></label>
        <p>After creating an invitation, select a class and subject below and issue a private activation code.</p>
        <button name="action" value="invite" className={button}>Create invitation</button></form></details>
      <form action={edit} className={panel}>
        <label>Student name <input name="studentName" className={field} required maxLength={120}/></label>
        <label>Admission number <input name="admission" className={field} required maxLength={30}/></label>
        <label>Roll number <input name="roll" className={field} maxLength={10}/></label>
        <label>Student class <select className={field} name="group" required>{data.groups.map(g=><option value={g.id} key={g.id}>{g.name}</option>)}</select></label>
        <button className={button} name="action" value="add-student">Add student</button>
      </form>
      {data.invites.filter(r=>r.role==="teacher").map(r=><div className={panel} key={r.id}><strong>Activate {r.email}</strong><IssueCode id={r.id} kind="teacher" groups={data.groups.map(({id,name})=>({id,name}))} subjects={data.subjects}/></div>)}
      {data.invites.filter(r=>r.role==="teacher").map(r=><form key={r.id} action={edit} className={panel}>
        {r.email}<input type="hidden" name="id" value={r.id}/>{confirm}
        <button name="action" value="revoke" className={field}>Revoke invitation</button></form>)}
      {data.teachers.map(t=><form key={t.user_id} className={panel} action={edit}>
        <strong>{t.name||t.email} · {t.status}</strong>
        <input type="hidden" name="id" value={t.user_id}/>
        <input type="hidden" name="status" value={t.status==="active"?"disabled":"active"}/>{confirm}
        <button className={field} name="action" value="teacher-status">{t.status==="active"?"Deactivate teacher":"Reactivate teacher"}</button>
      </form>)}
      {data.groups.map(g=><form key={g.id} className={panel} action={edit}>
        <input type="hidden" name="id" value={g.id}/><strong>{g.name}</strong>
        <select className={field} aria-label="Class teacher" name="teacher" required defaultValue={g.class_teacher_id??""}>
          <option value="">Choose class teacher</option>
          {data.teachers.filter(t=>t.status==="active").map(t=><option key={t.user_id} value={t.user_id}>{t.name??t.email}</option>)}
        </select>{confirm}<button className={field} name="action" value="teacher">Assign class teacher</button></form>)}
    </details>}
    <form key={params.toString()} className={panel}>
      <input type="hidden" name="role" value={admin?"admin":"teacher"}/>
      <input className={field} aria-label="Student name or admission number" name="q" placeholder="Name or admission number" defaultValue={q}/>
      <select className={field} name="group" aria-label="Class" defaultValue={group??""}><option value="">All classes</option>
        {data.groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select>
      {admin && <select className={field} name="status" defaultValue={status} aria-label="Enrollment"><option value="active">Active</option><option value="left">Archived</option></select>}
      <select className={field} name="sort" defaultValue={sort} aria-label="Sort"><option value="name">Student name</option><option value="admission">Admission number</option></select>
      <button className={button}>Search students</button>
    </form>
    <div className="mt-4 flex items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">{status==="left"?"Archived students":"Active student list"}</h2>
      <Link className="inline-flex min-h-11 items-center rounded-lg px-2 font-semibold text-teal-800 underline" href={admin?"/live/directory":"/live/directory?role=teacher"}>Clear filters</Link>
    </div>
    {!data.students.length && <p className={panel}>No matching students.</p>}
    {data.students.slice(0,25).map(s=><details key={s.id} className={panel} open={p.student===s.id}>
      <summary>{s.full_name} · {s.group_name} · {s.admission_no}</summary>
      {admin && <form action={edit} className={panel}>
        <input type="hidden" name="id" value={s.id}/>
        <label>Student name <input className={field} name="name" required defaultValue={s.full_name}/></label>
        <label>Roll number <input className={field} name="roll" maxLength={10} defaultValue={s.roll_no??""}/></label>
        <select className={field} aria-label="Status" name="status" defaultValue={status}><option value="active">Active</option><option value="left">Archived</option></select>
        {confirm}<button name="action" value="student" className={button}>Save student</button>
      </form>}
      {p.student===s.id?<Records area={area} student={s.id}/>:<Link className="underline" href={"?"+params+"&page="+page+"&student="+s.id}>Open records</Link>}
    </details>)}
    <nav className="mt-4 flex gap-4">{page>0&&<Link href={"?"+params+"&page="+(page-1)}>Previous</Link>}
      {data.students.length>25&&<Link href={"?"+params+"&page="+(page+1)}>Next</Link>}</nav>
  </LiveShell>;
}
