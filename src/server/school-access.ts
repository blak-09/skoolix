import "server-only";
import {z} from "zod";
import type {Tx} from "./db";

// Call only inside a server transaction with the actor taken from the session.
export async function registerSchool(tx:Tx, actor:string, input:unknown) {
  const {name,type}=z.object({name:z.string().trim().min(2).max(120),type:z.enum(["school","coaching"])}).parse(input);
  const [owner]=await tx.query("select id from public.profiles where id=$1 for update",[actor]);
  if(!owner) throw Error("profile");
  if((await tx.query("select 1 from public.memberships where user_id=$1 and role='admin'",[actor])).length) throw Error("existing school");
  const [org]=await tx.query<{id:string;join_code:string}>(
    "insert into public.organizations(name,type,created_by,join_code) values($1,$2,$3,private.new_join_code()) returning id,join_code",[name,type,actor]);
  await tx.query("insert into public.memberships(org_id,user_id,role) values ($1,$2,'admin')",[org.id,actor]);
  await tx.query(`insert into public.academic_years(org_id,label,starts_on,ends_on,is_current)
    select $1, public.academic_year_label(current_date), start_date,(start_date+interval '1 year - 1 day')::date,true
    from (select public.academic_year_start(current_date) start_date) y`,[org.id]);
  await tx.query("insert into public.subjects(org_id,name) select $1,s from unnest(array['Mathematics','Science','English','Hindi','Social Science']) s",[org.id]);
  await tx.query("insert into private.school_setup(org_id) values($1)",[org.id]);
  await tx.query("insert into private.activity(actor,event,target) values($1,'school_registered',$2)",[actor,org.id]);
  return org;
}

export async function requestTeaching(tx:Tx,user:string,raw:unknown){
  const code=z.string().trim().toUpperCase().regex(/^[A-Z0-9]{6}$/).parse(raw);
  const [row]=await tx.query(`insert into private.teacher_requests(org_id,user_id)
    select o.id,$1 from public.organizations o where o.join_code=$2
    and not exists(select 1 from public.memberships where org_id=o.id and user_id=$1 and role in ('teacher','admin'))
    on conflict do nothing returning id`,[user,code]);
  if(!row) throw Error("request unavailable");
}

export async function decideTeacher(tx:Tx,actor:string,org:string,form:FormData){
  const request=z.uuid().parse(form.get("request"));
  const decision=z.enum(["approved","rejected"]).parse(form.get("decision"));
  const [r]=await tx.query<{user_id:string}>(`select r.user_id from private.teacher_requests r
    join public.memberships m on m.org_id=r.org_id and m.role='admin' and m.user_id=$1 and m.status='active'
    where r.org_id=$2 and r.id=$3 and r.status='pending' and r.user_id<>$1 for update of r,m`,[actor,org,request]);
  if(!r) throw Error("not allowed");
  if(decision==="approved"){
    const group=z.uuid().parse(form.get("group"));
    const subject=z.uuid().parse(form.get("subject"));
    if(!form.has("verified")) throw Error("verify");
    await tx.query("insert into public.memberships(org_id,user_id,role) values($1,$2,'teacher')",[org,r.user_id]);
    const result=await tx.query(`insert into public.teacher_assignments(org_id,teacher_id,group_id,subject_id)
      select $1,$2,g.id,s.id from public.groups g join public.subjects s on s.org_id=g.org_id
      join public.academic_years y on y.id=g.academic_year_id and y.org_id=g.org_id
      where g.org_id=$1 and g.id=$3 and s.id=$4 and y.is_current returning id`,[org,r.user_id,group,subject]);
    if(!result.length) throw Error("invalid assignment");
    await tx.query(`update public.invitations set status='revoked' where org_id=$1 and role='teacher'
      and status='pending' and email=(select email from public.profiles where id=$2)`,[org,r.user_id]);
  }
  await tx.query("update private.teacher_requests set status=$1,decided_by=$2,decided_at=now() where id=$3",[decision,actor,request]);
  await tx.query("insert into private.activity(actor,event,target) values($1,$2,$3)",[actor,"teacher_"+decision,request]);
}
