import {Submit} from "./submit";
import {getNow} from "next-intl/server";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {z} from "zod";
import {inArea} from "@/server/area";

const parentPage="/live/parent?view=meeting";
const teacherPage="/live/teacher/records?view=meeting";

async function requestMeeting(form:FormData){
  "use server";
  try{
    const student=z.uuid().parse(form.get("student"));
    const day=z.iso.date().parse(form.get("day"));
    const note=z.string().trim().min(1).max(240).parse(form.get("note"));
    await inArea("parent",async(tx,{org})=>{
      const rows=await tx.query(`insert into public.meeting_requests
        (org_id,group_id,student_id,teacher_id,requested_day,note)
        select e.org_id,g.id,e.student_id,g.class_teacher_id,$3::date,$4
        from public.enrollments e join public.groups g on g.id=e.group_id
        join public.academic_years y on y.id=e.academic_year_id and y.is_current
        where e.org_id=$1 and e.student_id=$2 and g.class_teacher_id is not null
        returning id`,[org.org_id,student,day,note]);
      if(rows.length!==1)throw Error("Invalid request");
    });
  }catch{redirect(parentPage+"&failed=1");}
  revalidatePath("/live/parent");
  revalidatePath("/live/teacher/records");
  redirect(parentPage);
}

async function decideMeeting(form:FormData){
  "use server";
  try{
    const id=z.uuid().parse(form.get("id"));
    const decision=z.enum(["accepted","declined"]).parse(form.get("decision"));
    await inArea("teacher",async(tx,{org})=>{
      const rows=await tx.query(`update public.meeting_requests set decision=$1
        where id=$2 and org_id=$3 and teacher_id=auth.uid() and decision='pending' returning id`,
        [decision,id,org.org_id]);
      if(!rows.length)throw Error("No pending request");
    });
  }catch{redirect(teacherPage+"&failed=1");}
  revalidatePath("/live/parent");
  revalidatePath("/live/teacher/records");
  redirect(teacherPage);
}

export async function Meetings({student}:{student?:string}){
  const rows=await inArea(student?"parent":"teacher",async(tx,{org})=>{
    const [schema]=await tx.query<{ready:boolean}>("select to_regclass('public.meeting_requests') is not null as ready");
    if(!schema.ready)return null;
    return tx.query<{id:string;name:string;day:string;note:string;decision:string}>(`
      select m.id,s.full_name as name,m.requested_day::text as day,m.note,m.decision
      from public.meeting_requests m join public.students s on s.id=m.student_id
      where m.org_id=$1 and (($2::uuid is null and m.teacher_id=auth.uid())
        or (m.student_id=$2 and m.parent_id=auth.uid()))
      order by (m.decision='pending') desc,m.created_at desc limit 100`,[org.org_id,student??null]);
  });
  if(!rows)return <p>Meeting requests are currently unavailable.</p>;
  const today=(await getNow()).getTime()+19800000;
  return <section className="my-5 grid gap-4 rounded-xl border border-line bg-white p-5">
    <h2 className="text-xl font-bold">Meeting requests</h2>
    {!rows.length && <p>No requests yet.</p>}
    {rows.map(r=><article key={r.id} className="border-t border-line pt-3">
      <strong>{r.name} · {r.day} · {r.decision}</strong>
      <p>{r.note}</p>
      {!student && r.decision==="pending" && <form action={decideMeeting} className="mt-2 flex gap-3">
        <input type="hidden" name="id" value={r.id}/>
        <Submit name="decision" value="accepted" className="min-h-11 rounded-lg bg-navy px-4 text-white">Accept date</Submit>
        <Submit name="decision" value="declined" className="min-h-11 rounded-lg border px-4">Decline</Submit>
      </form>}
    </article>)}
    {student && !rows.some(r=>r.decision==="pending") && <form action={requestMeeting} className="grid gap-3">
      <input type="hidden" name="student" value={student}/>
      <label>Preferred date<input className="block min-h-11 w-full rounded-lg border px-3" required type="date" name="day"
        min={new Date(today).toISOString().slice(0,10)} max={new Date(today+90*86400000).toISOString().slice(0,10)}/></label>
      <label>Reason for meeting<textarea className="block w-full rounded-lg border p-3" name="note" required maxLength={240}/></label>
      <Submit className="min-h-11 rounded-lg bg-navy px-4 text-white">Request class teacher meeting</Submit>
    </form>}
  </section>;
}
