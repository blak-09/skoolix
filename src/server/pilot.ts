import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import type {Tx} from "./db";
import {workEmail} from "@/lib/account-validation";

const hash=(value:string)=>createHash("sha256").update(value).digest("hex");
const token=()=>randomBytes(32).toString("base64url");
const code=z.string().trim().regex(/^[\w-]{43}$/);
const id=z.uuid();

export async function issuePass(tx:Tx,actor:string,invitation:string,group:string|null,subject:string|null) {
  const [row]=await tx.query<{org_id:string;role:string}>(`select i.org_id,i.role from public.invitations i
    join public.profiles p on p.id=$2 left join private.account_settings a on a.user_id=p.id
    where i.id=$1 and i.status='pending' and not coalesce(a.disabled,false) and
      ((i.role='admin' and p.is_platform_admin) or (i.role='teacher' and exists
        (select 1 from public.memberships where user_id=$2 and org_id=i.org_id and role='admin' and status='active')))
    for update of i`,[id.parse(invitation),actor]);
  if(!row) throw Error("denied");
  if(row.role==="teacher"){id.parse(group);id.parse(subject);}
  else if(group||subject) throw Error("invalid");
  const value=token();
  await tx.query(`insert into private.staff_passes(invitation,org_id,digest,expires_at,group_id,subject_id)
    values($1,$2,$3,now()+interval '48 hours',$4,$5)
    on conflict(invitation) do update set digest=excluded.digest,expires_at=excluded.expires_at,
    group_id=excluded.group_id,subject_id=excluded.subject_id where private.staff_passes.used_at is null`,
    [invitation,row.org_id,hash(value),group,subject]);
  await tx.query("insert into private.activity(actor,event,target) values($1,'staff_activation_issued',$2)",[actor,invitation]);
  return value;
}

export async function validPass(tx:Tx,email:string,value:string){
  const rows=await tx.query(`select 1 from private.staff_passes s join public.invitations i on i.id=s.invitation and i.org_id=s.org_id
    where s.digest=$1 and i.email=$2 and s.expires_at>now() and s.used_at is null and i.status='pending'`,[hash(code.parse(value)),workEmail.parse(email)]);
  return rows.length===1;
}

export async function acceptPass(tx:Tx,user:string,value:unknown,staff:Record<string,unknown>) {
  const profile=z.object({designation:z.string().trim().min(2).max(80),employee:z.string().trim().max(40).optional(),language:z.enum(["en","hi"])}).parse(staff);
  const [r]=await tx.query<{invitation:string;org_id:string;role:string;group_id:string|null;subject_id:string|null}>(`
    select s.invitation,s.org_id,i.role,s.group_id,s.subject_id from private.staff_passes s
    join public.invitations i on i.id=s.invitation and i.org_id=s.org_id
    join auth.users u on u.id=$2 and lower(u.email)=i.email
    left join private.account_settings a on a.user_id=u.id
    where s.digest=$1 and i.status='pending' and s.used_at is null and s.expires_at>now()
      and not coalesce(a.disabled,false) and u.email_confirmed_at is not null
      and (u.banned_until is null or u.banned_until<now()) for update of i,s`,[hash(code.parse(value)),user]);
  if(!r) throw Error("invalid invitation");
  await tx.query("insert into public.memberships(org_id,user_id,role) values($1,$2,$3)",[r.org_id,user,r.role]);
  if(r.role==="teacher") {
    if(!r.group_id||!r.subject_id) throw Error("missing assignment");
    await tx.query("insert into public.teacher_assignments(org_id,teacher_id,group_id,subject_id) values($1,$2,$3,$4)",[r.org_id,user,r.group_id,r.subject_id]);
  }
  await tx.query("insert into private.staff_details(org_id,user_id,role,designation,employee_id,language) values($1,$2,$3,$4,$5,$6)",[r.org_id,user,r.role,profile.designation,profile.employee||null,profile.language]);
  await tx.query("update private.staff_passes set used_at=now() where invitation=$1",[r.invitation]);
  await tx.query("update public.invitations set status='accepted',accepted_at=now() where id=$1",[r.invitation]);
  await tx.query("insert into private.activity(actor,event,target) values($1,'staff_activation_used',$2)",[user,r.invitation]);
}

export async function requestReset(tx:Tx,email:string){
  await tx.query(`insert into private.reset_requests(user_id)
    select u.id from auth.users u join public.profiles p on p.id=u.id
    where lower(u.email)=$1 and not p.is_platform_admin and u.email_confirmed_at is not null
    on conflict do nothing`,[workEmail.parse(email)]);
}

export async function issueReset(tx:Tx,actor:string,request:string){
  const value=token();
  const changed=await tx.query(`update private.reset_requests r set digest=$1,expires_at=now()+interval '15 minutes',issued_by=$2
    where id=$3 and used_at is null and user_id<>$2 and exists(select 1 from public.profiles where id=$2 and is_platform_admin)
    and not exists(select 1 from public.profiles where id=r.user_id and is_platform_admin) returning id`,[hash(value),actor,id.parse(request)]);
  if(!changed.length) throw Error("denied");
  await tx.query("insert into private.activity(actor,event,target) values($1,'reset_issued',$2)",[actor,request]);
  return value;
}

export async function takeReset(tx:Tx,email:string,value:string){
  const [row]=await tx.query<{user_id:string}>(`update private.reset_requests r set used_at=now()
    from auth.users u join public.profiles p on p.id=u.id left join private.account_settings a on a.user_id=u.id
    where u.id=r.user_id and not p.is_platform_admin and not coalesce(a.disabled,false)
      and lower(u.email)=$1 and r.digest=$2 and r.used_at is null and r.expires_at>now() returning r.user_id`,
    [workEmail.parse(email),hash(code.parse(value))]);
  if(!row) throw Error("invalid reset");
  await tx.query("delete from private.web_sessions where user_id=$1",[row.user_id]);
  await tx.query("insert into private.activity(actor,event) values($1,'reset_redeemed')",[row.user_id]);
  return row.user_id;
}

export async function provision(tx:Tx,actor:string,form:FormData){
  const email=workEmail.parse(form.get("email"));
  const name=z.string().trim().min(2).max(120).parse(form.get("name"));
  const type=z.enum(["school","coaching"]).parse(form.get("type"));
  const lead=form.get("lead")?id.parse(form.get("lead")):null;
  if(lead && !(await tx.query("select id from private.leads where id=$1 and status in ('approved','pilot') for update",[lead])).length) throw Error("approval required");
  await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[actor]);
  const [org]=await tx.query<{id:string}>("select public.create_organization($1,$2,$3) as id",[name,type,email]);
  await tx.query("insert into private.school_setup(org_id,lead_id) values($1,$2)",[org.id,lead]);
  if(lead) await tx.query("update private.leads set status='converted',updated_at=now() where id=$1",[lead]);
  await tx.query("insert into private.activity(actor,event,target) values($1,'institution_created',$2)",[actor,org.id]);
  return org.id;
}
