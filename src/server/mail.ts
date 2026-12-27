import "server-only";
import type { Db, Tx } from "./db";

export const subjects = {
  result:"A result is ready in Skoolix",
  welcome:"Welcome to Skoolix",
  password:"Your Skoolix password changed",
  security:"Skoolix account security update",
  received:"We received your Skoolix request",
  admin:"New Skoolix enquiry",
  scheduled:"Your Skoolix demo is scheduled",
};

export async function enqueue(tx: Tx, template: keyof typeof subjects, recipient:string, body:string, lead?:string) {
  await tx.query("insert into private.delivery(template,recipient,body,lead_id) values ($1,$2,$3,$4)",
    [template, recipient, body, lead ?? null]);
}

export async function deliver(db:Db, limit=5) {
  if (!process.env.RESEND_API_KEY || !process.env.MAIL_FROM || !process.env.LEADS_ADMIN_EMAIL || !process.env.DATABASE_URL || process.env.SKOOLIX_MAIL_ENABLED !== "1") return 0;
  let sent=0;
  for(let i=0;i<limit;i++){
    const [job] = await db.asSystem(tx=>tx.query<{id:string;template:keyof typeof subjects;recipient:string;body:string;attempts:number}>(
      `update private.delivery set attempts=attempts+1,next_at=now()+interval '5 minutes'
       where id=(select d.id from private.delivery d where sent_at is null and attempts<6 and next_at<=now()
       and (d.family_link is null or exists (
         select 1 from public.parent_links l join private.account_settings a on a.user_id=l.parent_id
         join auth.users u on u.id=l.parent_id
         where l.id=d.family_link and l.status='approved' and a.updates and not a.disabled
         and lower(u.email)=d.recipient and u.email_confirmed_at is not null))
       order by next_at for update skip locked limit 1) returning id,template,recipient,body,attempts`));
    if(!job) break;
    let failure:string|null = "network";
    try {
      const response=await fetch("https://api.resend.com/emails",{
        method:"POST", redirect:"error",signal:AbortSignal.timeout(8000),
        headers:{"Content-Type":"application/json",Authorization:"Bearer "+process.env.RESEND_API_KEY,"Idempotency-Key":job.id},
        body:JSON.stringify({from:process.env.MAIL_FROM,to:[job.recipient || process.env.LEADS_ADMIN_EMAIL],
          subject:subjects[job.template],text:"Skoolix\n\n"+job.body+"\n\nFor your security, never share a password or verification code.\nThe Skoolix team"}),
      });
      failure=response.ok ? null : "HTTP "+response.status;
    } catch { /* Keep only a safe failure category. */ }
    await db.asSystem(tx=>tx.query(`update private.delivery set failure=$2, sent_at=case when $2::text is null then now() end,
      next_at=now()+interval '1 minute'*power(2,attempts) where id=$1 and attempts=$3`,[job.id,failure,job.attempts]));
    if (!failure) sent++;
  }
  return sent;
}
