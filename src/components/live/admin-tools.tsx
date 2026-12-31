import {redirect} from "next/navigation";
import Link from "next/link";
import {inArea} from "@/server/area";
import {PrintButton} from "./print-button";
import {siteOrigin} from "@/server/auth/production";

async function saveAlerts(form:FormData){
  "use server";
  const alerts={requests:form.has("requests"),reviews:form.has("reviews")};
  try {
    await inArea("admin",async(tx,{org})=>{
      await tx.query("select pg_advisory_xact_lock(hashtext($1::text))",[org.org_id]);
      await tx.query("select public.save_school_setup($1,coalesce(public.read_school_setup($1),'{}'::jsonb) || $2::jsonb)",[org.org_id,JSON.stringify({alerts})]);
    });
  } catch {redirect("/live/admin?view=notifications&error=1");}
  redirect("/live/admin?view=notifications&saved=1");
}

export async function AdminTools({view,saved,error}:{view:string;saved?:string;error?:string}){
  if(view==="letter"){
    const [school]=await inArea("admin",(tx,{org})=>tx.query<{name:string;join_code:string}>("select name,join_code from public.organizations where id=$1",[org.org_id]));
    return <article className="space-y-5 rounded-2xl border border-line bg-white p-8">
      <h1 className="text-3xl font-bold">{school.name}</h1>
      <h2 className="text-xl font-semibold">Join our school on Skoolix</h2>
      <p>Dear parent or guardian,</p>
      <p>Open <strong>{new URL("/join/parent",siteOrigin()).href}</strong> and create your account or sign in. Enter the school code below and your child’s admission number.</p>
      <p className="text-2xl font-bold tracking-widest">{school.join_code}</p>
      <p>The school will verify your request before granting access. Keep your child’s admission number private.</p>
      <PrintButton/>
    </article>;
  }
  if(view==="audit"){
    const rows=await inArea("admin",(tx,{org})=>tx.query<{table_name:string;action:string;at:string}>(
      "select table_name,action,to_char(created_at at time zone 'Asia/Kolkata','DD Mon YYYY HH24:MI') at from public.audit_log where org_id=$1 order by created_at desc limit 100",[org.org_id]));
    return <><h1 className="text-3xl font-bold">Audit log</h1>
      <p className="my-3">Latest 100 school changes · India time</p>
      {!rows.length && <p>No changes recorded.</p>}
      <ul className="divide-y divide-line rounded-xl bg-white">{rows.map((r,i)=><li className="flex flex-wrap justify-between gap-3 p-4" key={i}><strong>{r.table_name} · {r.action}</strong><time>{r.at}</time></li>)}</ul></>;
  }
  const [row]=await inArea("admin",(tx,{org})=>tx.query<{alerts:{requests?:boolean;reviews?:boolean}|null}>("select public.read_school_setup($1)->'alerts' as alerts",[org.org_id]));
  return <><h1 className="text-3xl font-bold">Alert settings</h1>
    <form action={saveAlerts} className="mt-5 grid gap-4 rounded-xl border border-line bg-white p-5">
      <h2 className="text-xl font-bold">School dashboard reminders</h2>
      <p>Choose what to highlight on the school overview for administrators.</p>
      <label><input type="checkbox" name="requests" defaultChecked={row.alerts?.requests!==false}/> Pending family requests</label>
      <label><input type="checkbox" name="reviews" defaultChecked={row.alerts?.reviews!==false}/> Copies awaiting teacher review</label>
      <button className="min-h-11 rounded-xl bg-navy px-5 text-white">Save reminders</button>
      {saved && <p role="status">Reminder settings saved.</p>}
      {error && <p role="alert">Unable to save reminders. Try again.</p>}
    </form>
    <Link className="my-4 inline-block underline" href="/live/admin">Return to school overview</Link></>;
}
