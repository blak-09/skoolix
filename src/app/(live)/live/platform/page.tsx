import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { LiveShell } from "@/components/live/live-shell";
import { platform } from "@/server/platform";
import { getViewer } from "@/server/viewer";
import {provision} from "@/server/pilot";
import { findLeads, updateLead } from "@/server/leads";
import { statuses } from "@/lib/leads";
import {IssueCode} from "@/components/live/issue-code";
import { getDb } from "@/server/db";
import { after } from "next/server";
import { deliver, enqueue } from "@/server/mail";
import { Refresh } from "@/components/live/refresh";

async function manage(form:FormData) {
  "use server";
  try {
    const action=form.get("action");
    if(action==="organization"){
      await platform((tx,actor)=>provision(tx,actor,form));
    }else await platform(async(tx,actor)=>{
      if(action==="lead") return updateLead(tx,actor,form);
      if(action==="intake"){
        if(!form.has("confirm")) throw new Error("confirm");
        const enabled=z.enum(["open","closed"]).parse(form.get("value"))==="open";
        await tx.query("update private.platform_settings set accept_requests=$1 where singleton",[enabled]);
        await tx.query("insert into private.activity(actor,event) values($1,$2)",[actor,enabled?"requests_opened":"requests_paused"]);
        return;
      }
      const id=z.uuid().parse(form.get("id"));
      if(action==="retry"){
        await tx.query("update private.delivery set attempts=0,next_at=now(),failure=null where id=$1 and sent_at is null and attempts>=6",[id]);
      }else{
        const disabled=z.enum(["disable","enable"]).parse(action)==="disable";
        if(!form.has("confirm")||actor===id) throw new Error("denied");
        const [target]=await tx.query<{email:string}>("select email from public.profiles where id=$1 and not is_platform_admin for update",[id]);
        if(!target) throw new Error("denied");
        await tx.query("insert into private.account_settings(user_id,disabled) values($1,$2) on conflict(user_id) do update set disabled=excluded.disabled",[id,disabled]);
        if(disabled) await tx.query("delete from private.web_sessions where user_id=$1",[id]);
        await enqueue(tx,"security",target.email,"A platform administrator has "+(disabled?"suspended":"restored")+" your Skoolix access.");
      }
      await tx.query("insert into private.activity(actor,event,target) values($1,$2,$3)",[actor,action,id]);
    });
  }catch { redirect("/live/platform?failed=1"); }
  after(async()=>{await deliver(await getDb(),2).catch(()=>{});});
  redirect("/live/platform?saved=1");
}

type Params={q?:string;status?:string;page?:string;days?:string;failed?:string;saved?:string;user?:string;org?:string;usersPage?:string;orgPage?:string};
const field="min-h-11 rounded-lg border border-line bg-surface px-3";
const button="min-h-11 rounded-lg bg-navy px-4 text-white";
const panel="mt-4 grid gap-3 rounded-xl border border-line bg-surface p-4";
const stamp=(d:Date)=>new Date(d).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"});

export default async function Platform({searchParams}:{searchParams:Promise<Params>}) {
  const viewer=await getViewer();
  if(!viewer) redirect("/login");
  if(!viewer.isPlatformAdmin) redirect("/live");
  const p=await searchParams;
  const q=String(p.q??"").slice(0,120),status=String(p.status??"");
  const days=p.days==="7"?7:p.days==="90"?90:30;
  const page=Math.min(100000,Math.max(0,Math.floor(Number(p.page)||0)));
  const query=new URLSearchParams({q,status,days:String(days)}).toString();
  const index=(raw?:string)=>Math.min(100000,Math.max(0,Math.floor(Number(raw)||0)));
  const usersPage=index(p.usersPage),orgPage=index(p.orgPage);
  const user=String(p.user??"").slice(0,200),org=String(p.org??"").slice(0,120);
  function pages(key:"usersPage"|"orgPage",current:number,count:number){
    const href=(n:number)=>"?"+new URLSearchParams({[key]:String(n),user,org,days:String(days)});
    return <nav className="flex gap-4 py-2" aria-label={key==="usersPage"?"User pages":"Organization pages"}>
      {current>0 && <Link href={href(current-1)}>Previous</Link>}
      {count>50 && <Link href={href(current+1)}>Next</Link>}
    </nav>;
  }
  const data=await platform(async tx=>({
    resets:await tx.query<{id:string;email:string}>("select r.id,u.email from private.reset_requests r join auth.users u on u.id=r.user_id where r.used_at is null order by requested_at desc limit 100"),
    pending:await tx.query<{id:string;email:string;name:string}>("select i.id,i.email,o.name from public.invitations i join public.organizations o on o.id=i.org_id where i.role='admin' and i.status='pending' order by i.created_at desc limit 100"),
    accepting:(await tx.query<{accept_requests:boolean}>("select accept_requests from private.platform_settings where singleton"))[0]?.accept_requests,
    leads:await findLeads(tx,q,status,page),
    metering:await tx.query<{kind:string;checks:number;cost:string;tokens:string}>(`select kind,count(*)::int as checks,
      round(sum(cost_paise)/100,2)::text as cost, sum(input_tokens::bigint+output_tokens)::text as tokens
      from public.ai_usage where created_at>=now()-$1::int*interval '1 day' group by kind order by kind`,[days]),
    totals:(await tx.query<Record<string,number>>(`select count(*)::int as registered,
      count(*) filter(where created_at>=now()-$1::int*interval '1 day')::int as registrations,
      (select count(distinct user_id)::int from private.auth_events where outcome='login_ok' and created_at>=now()-$1::int*interval '1 day') as active,
      (select count(distinct user_id)::int from public.memberships where status='active' and role='teacher') as teachers,
      (select count(distinct user_id)::int from public.memberships where status='active' and role='parent') as parents,
      (select count(*)::int from public.students where status='active') as students,
      (select count(*)::int from private.leads where kind='demo') as demos,
      (select count(*)::int from private.leads where kind='demo' and status='new') as pending,
      (select count(*)::int from public.homework_submissions) as submissions,
      (select count(*)::int from public.ai_usage) as checks,
      (select count(*)::int from public.organizations) as organizations,
      (select count(*)::int from private.delivery where sent_at is null) as queued
      from public.profiles`,[days]))[0],
    trend:await tx.query<{day:string;n:number}>(`select (created_at at time zone 'Asia/Kolkata')::date::text as day,count(*)::int as n
      from public.profiles where created_at>=now()-$1::int*interval '1 day' group by 1 order by 1 desc`,[days]),
    users:await tx.query<{id:string;email:string;roles:string|null;last_login:Date|null;disabled:boolean;requested:boolean}>(`select p.id,p.email,a.disabled,a.deletion_requested_at is not null as requested,
      (select max(e.created_at) from private.auth_events e where e.user_id=p.id and e.outcome='login_ok') as last_login,
      (select string_agg(o.name||' / '||initcap(m.role::text),', ' order by o.name,m.role)
       from public.memberships m join public.organizations o on o.id=m.org_id
       where m.user_id=p.id and m.status='active') as roles
      from public.profiles p left join private.account_settings a on a.user_id=p.id where not p.is_platform_admin and position(lower($1) in lower(p.email))>0
      order by a.deletion_requested_at nulls last,p.created_at desc,p.id limit 51 offset $2`,[user,usersPage*50]),
    events:await tx.query<{event:string;created_at:Date}>("select event,created_at from private.activity order by id desc limit 30"),
    failures:await tx.query<{id:string;template:string;failure:string}>("select id,template,failure from private.delivery where sent_at is null and attempts>=6 limit 30"),
    orgs:await tx.query<{id:string;name:string}>("select id,name from public.organizations where position(lower($1) in lower(name))>0 order by name,id limit 51 offset $2",[org,orgPage*50]),
  }));
  return <LiveShell role="platform" orgName="Skoolix platform" links={[]}>
    <Refresh />
    <h1 className="text-3xl font-bold">Platform overview</h1>
    {p.failed && <p role="alert">Update failed. Check the fields and your permissions.</p>}
    {p.saved && <p role="status">Saved.</p>}
    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">{Object.entries(data.totals).map(([key,value])=>
      <div key={key} className="rounded-xl bg-surface p-3 capitalize">{key}<strong className="block text-2xl">{value}</strong></div>)}</div>
    <details className={panel}><summary>Server AI usage · last {days} days</summary>
      <p>Estimated cost from recorded checks. Private on-device reviews are excluded.</p>
      {data.metering.length?data.metering.map(m=><p key={m.kind}>{m.kind==="test"?"Exams":"Homework"} · {m.checks} checks · {m.tokens} tokens · ₹{m.cost}</p>):<p>No server checks recorded in this period.</p>}
    </details>
    <details className={panel}><summary>Registrations and active users · last {days} days</summary>
      <form><select name="days" aria-label="Date range" defaultValue={days}>{[7,30,90].map(n=><option key={n} value={n}>{n} days</option>)}</select><button className={field}>Apply</button></form>
      {!data.trend.length && <p>No registrations in this period.</p>}
      {data.trend.map(r=><p key={r.day}>{r.day} <meter value={r.n} max={Math.max(...data.trend.map(d=>d.n))} /> {r.n}</p>)}
    </details>
    <details className={panel}><summary>Account recovery ({data.resets.length})</summary>
      {data.resets.map(r=><div key={r.id}>{r.email}<IssueCode kind="reset" id={r.id}/></div>)}
    </details>
    <details className={panel}><summary>School admin activations ({data.pending.length})</summary>
      {data.pending.map(r=><div key={r.id}>{r.name} · {r.email}<IssueCode kind="admin" id={r.id}/></div>)}
    </details>
    <details id="settings" className={panel}><summary>Platform settings</summary>
      <form action={manage}>
        <p>Demo and quote requests are {data.accepting?"open":"paused"}.</p>
        <input type="hidden" name="value" value={data.accepting?"closed":"open"}/>
        <label><input type="checkbox" required name="confirm"/> Confirm change</label>
        <button className={field} name="action" value="intake">{data.accepting?"Pause requests":"Open requests"}</button>
      </form>
    </details>
    <details id="users" className={panel} open={p.user!==undefined || p.usersPage!==undefined}><summary>Users and deletion requests</summary>
      <form><input className={field} name="user" aria-label="Search users" defaultValue={user}/><button className={field}>Search</button></form>
      {!data.users.length && <p>No matching users.</p>}
      {pages("usersPage",usersPage,data.users.length)}
      {data.users.slice(0,50).map(u=><form key={u.id} action={manage} className="grid gap-2 border-t py-2">
        <strong className="break-all">{u.email}</strong>
        <span>{u.roles||"No active school role"}</span>
        <span>Last sign-in · {u.last_login?stamp(u.last_login):"No sign-in recorded"}</span> {u.requested && "· Deletion requested"}
        <input type="hidden" name="id" value={u.id}/><label><input required type="checkbox" name="confirm"/> Confirm account change</label>
        <button className={field} name="action" value={u.disabled?"enable":"disable"}>{u.disabled?"Restore access":"Suspend access"}</button>
      </form>)}
    </details>
    <details id="institutions" className={panel} open={p.org!==undefined || p.orgPage!==undefined}><summary>Organizations</summary>
      <form><input className={field} name="org" aria-label="Search organizations" defaultValue={org}/><button className={field}>Search</button></form>
      {!data.orgs.length && <p>No matching organizations.</p>}
      {pages("orgPage",orgPage,data.orgs.length)}
      {data.orgs.slice(0,50).map(o=><p key={o.id}>{o.name}</p>)}
      <form action={manage} className="grid gap-2"><input name="name" className={field} required placeholder="Organization name"/>
        <select aria-label="Type" name="type" className={field}><option value="school">School</option><option value="coaching">Coaching</option></select>
        <input type="email" className={field} name="email" required placeholder="First administrator email"/>
        <button name="action" value="organization" className={button}>Create organization and invite admin</button></form>
    </details>
    <details className={panel}><summary>Activity and failed email</summary>
      {data.failures.map(r=><form key={r.id} action={manage}>{r.template} · {r.failure}
        <input type="hidden" name="id" value={r.id}/><button name="action" value="retry" className={field}>Retry</button></form>)}
      {data.events.map((r,i)=><p key={i}>{stamp(r.created_at)} · {r.event}</p>)}
    </details>
    <h2 id="requests" className="mt-8 text-2xl font-bold">Demo and quote requests</h2>
    <form className={panel}><input className={field} name="q" defaultValue={q} placeholder="Search requests"/>
      <select className={field} aria-label="Status" name="status" defaultValue={status}><option value="">All statuses</option>{statuses.map(s=><option key={s}>{s}</option>)}</select>
      <button className={button}>Filter</button><a className="underline" href={"/live/platform/export?"+query}>Export matching CSV</a></form>
    {!data.leads.length && <p>No matching requests.</p>}
    {data.leads.slice(0,25).map(r=><details className={panel} key={r.id}><summary>{r.details.purpose==="school_registration"?"School registration · ":""}{r.org} · {r.status} · {stamp(r.created_at)}</summary>
      <p>Reference {r.id}</p>
      <p>{r.details.state} · {r.details.mode} {r.details.time} · {r.details.teachers || "Unspecified"} teachers</p>
      <p>{r.details.features?.join(", ")}</p>
      {["approved","pilot"].includes(r.status) && <form action={manage} className="grid gap-2">
        <input type="hidden" name="lead" value={r.id}/>
        <label>Institution name <input name="name" className={field} required defaultValue={r.org}/></label>
        <label>Type <select name="type" className={field} defaultValue={["coaching","tuition"].includes(r.details.orgType)?"coaching":"school"}><option value="school">School</option><option value="coaching">Coaching</option></select></label>
        <label>Approved administrator email <input name="email" required type="email" className={field} defaultValue={r.email}/></label>
        <button name="action" value="organization" className={button}>Create institution and prepare activation</button>
      </form>}
      <p>{r.name} · {r.details.purpose==="school_registration"?"School registration":r.kind} · {r.details.role} · {r.details.orgType} · {r.details.students} · {r.details.city} · {r.details.language}</p>
      <a className="underline" href={"mailto:"+r.email}>{r.email}</a> <a className="underline" href={"tel:+91"+r.phone}>{r.phone}</a>
      <p>{r.details.requirements}</p><p>{r.details.message}</p><p>Preferred date · {r.details.preferred||"Flexible"}</p>
      <form action={manage} className="grid gap-2"><input type="hidden" name="id" value={r.id}/>
        <label>Status <select className={field} name="status" defaultValue={r.status}>{statuses.filter(s=>s!=="converted"||r.status==="converted").map(s=><option key={s}>{s}</option>)}</select></label>
        <label>Scheduled time (IST) <input className={field} type="datetime-local" name="slot" defaultValue={r.scheduled_at?new Date(new Date(r.scheduled_at).getTime()+19800000).toISOString().slice(0,16):""}/></label>
        <label>Internal notes<textarea className={field+" w-full"} name="notes" maxLength={4000} defaultValue={r.notes}/></label>
        <button className={button} name="action" value="lead">Save request</button>
      </form></details>)}
    <nav className="flex gap-4 py-5">{page>0 && <Link href={"?"+query+"&page="+(page-1)}>Previous</Link>}
      {data.leads.length>25 && <Link href={"?"+query+"&page="+(page+1)}>Next</Link>}</nav>
  </LiveShell>;
}
