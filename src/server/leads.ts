import "server-only";
import { z } from "zod";
import { schema, statuses } from "@/lib/leads";
import type { Tx } from "./db";
import { enqueue } from "./mail";

export type Lead = {
  id:string; name:string; email:string; phone:string; org:string; notes:string; status:string; kind:string;
  created_at:Date; scheduled_at:Date|null; details:Omit<z.output<typeof schema>,"email"|"name"|"phone"|"org">;
};

export async function insertLead(tx:Tx, kind:unknown, value:unknown) {
  const {name,email,phone,org,...details}=schema.parse(value);
  if(kind==="school"){
    details.purpose="school_registration";
    kind="demo";
  } else delete details.purpose;
  if(details.preferred && details.preferred < new Date().toISOString().slice(0,10)) throw new Error("past_date");
  const [settings]=await tx.query<{accept_requests:boolean}>("select accept_requests from private.platform_settings where singleton for share");
  if(!settings?.accept_requests) throw new Error("intake_closed");
  await tx.query("select pg_advisory_xact_lock(hashtext($1))",[email]);
  const duplicate=await tx.query("select id from private.leads where email=$1 and lower(org)=lower($2) and kind=$3 and created_at>now()-interval '10 minutes'",[email,org,kind]);
  if(duplicate.length) throw Error("duplicate");
  const [row]=await tx.query<{id:string}>(
    "insert into private.leads(kind,name,email,phone,org,details) values($1,$2,$3,$4,$5,$6::jsonb) returning id",
    [z.enum(["demo","quote"]).parse(kind),name,email,phone,org,JSON.stringify(details)]);
  await enqueue(tx,"received",email,"Thank you for contacting Skoolix. Your request has been saved. Reference "+row.id+". We will follow up about your requirements.",row.id);
  await enqueue(tx,"admin","","A new request is waiting in the Skoolix platform inbox. Sign in to review reference "+row.id+".",row.id);
  return row.id;
}

export async function findLeads(tx:Tx,q:string,status:string,page:number) {
  const filter=statuses.find(s=>s===status)??"";
  return tx.query<Lead>(`select * from private.leads where ($1='' or status=$1)
    and ($2='' or position(lower($2) in lower(concat_ws(' ',name,email,phone,org,id::text)))>0)
    order by created_at desc,id limit 26 offset $3`,[filter,q.trim().slice(0,120),page*25]);
}

export async function updateLead(tx:Tx,actor:string,form:FormData) {
  const id=z.uuid().parse(form.get("id"));
  const status=z.enum(statuses).parse(form.get("status"));
  const notes=z.string().trim().max(4000).parse(form.get("notes"));
  const slot=String(form.get("slot")||"");
  const scheduled=slot ? new Date(z.iso.datetime({local:true}).parse(slot+":00")+"+05:30") : null;
  const [old]=await tx.query<Lead>("select * from private.leads where id=$1 for update",[id]);
  if(!old || status==="converted" || old.status==="converted" || (status==="scheduled" && !scheduled)) throw new Error("invalid_schedule");
  const notify=status==="scheduled" && scheduled && (old.status!==status || new Date(old.scheduled_at??0).getTime()!==scheduled.getTime());
  if(notify && scheduled.getTime() <= Date.now()) throw new Error("past_date");
  await tx.query("update private.leads set status=$2,notes=$3,scheduled_at=$4,updated_at=now() where id=$1",[id,status,notes,scheduled?.toISOString()??null]);
  if(notify || old.status==="scheduled" && status!=="scheduled")
    await tx.query("delete from private.delivery where lead_id=$1 and template='scheduled' and sent_at is null",[id]);
  if(notify) await enqueue(tx,"scheduled",old.email,"Your Skoolix demo is scheduled for "+scheduled.toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})+" IST. Reference "+id+".",id);
  await tx.query("insert into private.activity(actor,event,target) values($1,$2,$3)",[actor,"lead_"+status,id]);
}
