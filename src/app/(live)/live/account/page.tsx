import { contactPhone, roleNames, schoolRole } from "@/lib/account-validation";
import { RolePicker } from "@/components/live/role-picker";
import sharp from "sharp";
import Link from "next/link";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/server/db";
import { getViewer, ORG_COOKIE } from "@/server/viewer";
import { endSession, setFlowCookie } from "@/server/session";
import { authClient } from "@/server/auth/production";
import { hitRateLimit } from "@/server/auth/rate-limit";
import { enqueue } from "@/server/mail";
import { localOtpHarness } from "@/server/backend-mode";
import { AccountForm } from "@/components/live/account-form";
import { LiveShell } from "@/components/live/live-shell";

async function save(form:FormData) {
  "use server";
  const viewer=await getViewer();
  if(!viewer) redirect("/login");
  const id=viewer.userId;
  const db=await getDb();
  const action=form.get("action");
  let target="/live/account?saved=1";
  try {
    if(!await hitRateLimit(db,"settings:"+id,20,900)) throw new Error("limited");
    if(action==="switch"){
      const selected=viewer.memberships.find(m=>m.org_id+"/"+m.role===form.get("area"));
      if(!selected) throw new Error("denied");
      await setFlowCookie(ORG_COOKIE,selected.org_id,86400);
      target="/live/"+selected.role;
    } else if(action==="revoke"){
      await db.asSystem(async tx=>{
        await tx.query("delete from private.web_sessions where user_id=$1",[id]);
        await tx.query("insert into private.activity(actor,event) values($1,'sessions_revoked')",[id]);
      });
      await endSession();
      target="/login";
    } else if(action==="delete" || action==="unlink"){
      if(!viewer.email || !form.has("confirm") || !await hitRateLimit(db,"reauth:"+id,5,900)) throw new Error("verify");
      const auth=await authClient();
      const {data,error}=await auth.signInWithPassword({email:viewer.email,password:String(form.get("current")??"")});
      if(error || data.user?.id!==id || !data.user.email_confirmed_at) throw new Error("verify");
      try {
        if(action==="unlink"){
          const identity=data.user.identities?.find(i=>i.provider==="google");
          if(!identity || !data.user.identities?.some(i=>i.provider==="email") || (await auth.unlinkIdentity(identity)).error)
            throw new Error("unlink");
        }
        await db.asSystem(async tx=>{
          if(action==="delete") await tx.query(`insert into private.account_settings(user_id,deletion_requested_at) values($1,now())
            on conflict(user_id) do update set deletion_requested_at=now()`,[id]);
          await tx.query("insert into private.activity(actor,event) values($1,$2)",[id,action==="delete"?"deletion_requested":"google_disconnected"]);
          await enqueue(tx,"security",viewer.email!,action==="delete"?"Your account deletion request is pending review.":"Google sign-in has been disconnected.");
          await tx.query("delete from private.web_sessions where user_id=$1",[id]);
        });
      } finally { await auth.signOut({scope:"global"}); }
      await endSession();
      target="/login";
    } else {
      const name=z.string().trim().min(2).max(120).parse(form.get("name"));
      const phone=contactPhone.parse(form.get("phone"));
      const interest=form.has("interest")?schoolRole.parse(form.get("interest")):null;
      if(!viewer.fullName?.trim() && !viewer.memberships.length && !viewer.isPlatformAdmin && !interest) throw new Error("role");
      const image=form.get("avatar");
      let avatar:Buffer|null=null;
      if(image instanceof File && image.size){
        if(image.size>1000000) throw new Error("large");
        const decoder=sharp(Buffer.from(await image.arrayBuffer()),{limitInputPixels:12000000,failOn:"error"});
        const meta=await decoder.metadata();
        if(!["jpeg","png","webp"].includes(meta.format??"") || (meta.pages??1)>1) throw new Error("type");
        avatar=await decoder.rotate().resize(256,256).webp({quality:82}).toBuffer();
      }
      await db.asSystem(async tx=>{
        if(interest) await tx.query("insert into private.activity(actor,event) values($1,$2)",[id,"interest_"+interest]);
        await tx.query("update public.profiles set full_name=$2,phone=$3 where id=$1",[id,name,phone||null]);
        await tx.query(`insert into private.account_settings(user_id,updates,avatar,onboarded_at) values($1,$2,$3,now())
          on conflict(user_id) do update set updates=excluded.updates,avatar=case when $4 then null else coalesce(excluded.avatar,account_settings.avatar) end,
          onboarded_at=coalesce(account_settings.onboarded_at,now())`,[id,form.has("updates"),avatar,form.has("remove")]);
        await tx.query("insert into private.activity(actor,event) values($1,'profile_updated')",[id]);
      });
      if(!viewer.fullName?.trim()) target="/live";
    }
  } catch {redirect("/live/account?error=1");}
  redirect(target);
}

const panel="mt-5 grid gap-3 rounded-xl border border-line bg-surface p-4";
const field="block w-full min-h-11 rounded-lg border border-line p-2";
const button="min-h-11 rounded-lg bg-navy px-4 text-white";
export default async function Account({searchParams}:{searchParams:Promise<{error?:string;saved?:string;choose?:string}>}) {
  const viewer=await getViewer();
  if(!viewer) redirect("/login");
  const id=viewer.userId;
  const params=await searchParams;
  const {settings,events,google}=await (await getDb()).asSystem(async tx=>({
    settings:(await tx.query<{updates:boolean;avatar:boolean;requested:boolean}>("select updates,avatar is not null as avatar,deletion_requested_at is not null as requested from private.account_settings where user_id=$1",[id]))[0],
    events:await tx.query<{event:string;created_at:Date}>("select event,created_at from private.activity where actor=$1 union all select outcome,created_at from private.auth_events where user_id=$1 order by created_at desc limit 20",[id]),
    google:!localOtpHarness() && !!(await tx.query("select 1 from auth.identities where user_id=$1 and provider='google'",[id])).length,
  }));
  const setup=!viewer.fullName?.trim();
  const hasAccess=viewer.isPlatformAdmin||viewer.memberships.length>0;
  const multiple=Number(viewer.isPlatformAdmin)+viewer.memberships.length>1;
  return <LiveShell account orgName="Skoolix" links={setup||multiple?[]:[{href:hasAccess?"/live":"/live/join",label:hasAccess?"Dashboard":"Join school"}]}>
    <h1 className="text-3xl font-bold">{setup?"Complete your profile":params.choose && multiple?"Choose your dashboard":"Account settings"}</h1>
    {params.error && <p role="alert">Could not save. Check the details and your identity before trying again.</p>}
    {params.saved && <p role="status">Your changes were saved.</p>}
    {!setup && <section className={panel}>
      <h2 className="text-lg font-bold text-navy">Your school access</h2>
      {!hasAccess && <p>No school role assigned. Choose how to join or check for an invitation.</p>}
      {viewer.isPlatformAdmin && <Link className={button+" grid items-center"} href="/live/platform">Platform admin</Link>}
      {viewer.memberships.map(m=><form action={save} key={m.org_id+m.role}>
        <input name="area" type="hidden" value={m.org_id+"/"+m.role}/>
        <button className="flex min-h-12 w-full items-center justify-between gap-2 rounded-lg bg-teal-50 p-3 text-left font-semibold text-teal-800 hover:bg-teal-100" name="action" value="switch">
          <span>{m.org_name} · {roleNames[m.role]}</span><span aria-hidden>→</span>
        </button></form>)}
      <Link className="font-semibold text-teal-700 underline" href="/live/join?role=teacher">Activate staff invitation</Link>
      <Link href={hasAccess?"/live/join?role=parent":"/live/join"} className="font-semibold text-teal-700 underline">{hasAccess?"Request parent access":"Set up school access"}</Link>
    </section>}
    <form action={save} className={panel}>
      <p className="break-all">{viewer.email}</p>
      {setup && !hasAccess && <RolePicker/>}
      {setup && hasAccess && <p>After saving, you can open your assigned dashboard.</p>}
      {settings?.avatar && <a href="/api/account/avatar" className="underline">View profile picture</a>}
      <label>Full name<input className={field} defaultValue={viewer.fullName??""} name="name" minLength={2} maxLength={120} required/></label>
      <label>Contact phone (optional)<input className={field} type="tel" defaultValue={viewer.phone??""} name="phone" autoComplete="tel" maxLength={24}/></label>
      <label>Profile picture (optional) · JPEG, PNG or WebP up to 1 MB<input className={field} type="file" name="avatar" accept="image/jpeg,image/png,image/webp"/></label>
      {settings?.avatar && <label><input name="remove" type="checkbox"/> Remove picture</label>}
      <label><input name="updates" type="checkbox" defaultChecked={settings?.updates}/> Email me when a teacher releases a result</label>
      <button className={button}>{setup?"Save and continue":"Save profile"}</button>
    </form>
    {!setup && <>
    <details className={panel}><summary>Password and connected accounts</summary>
      <AccountForm mode="change"/>
      <p>Google · {google?"Connected":"Not connected"}</p>
      <p>Use a verified email and your current password to disconnect Google or request deletion. If you use Google only, set a password by email first.</p>
      <form className="grid gap-3" action={save}>
        <label>Current password<input className={field} type="password" name="current" autoComplete="current-password" required/></label>
        <label><input type="checkbox" name="confirm" required/> Confirm this change and sign out everywhere</label>
        {google && <button className={field} name="action" value="unlink">Disconnect Google</button>}
        {settings?.requested?<p>Deletion requested</p>:<button className={field} name="action" value="delete">Request account deletion</button>}
      </form>
    </details>
    <section className={panel}><h2>Recent activity</h2>
      {events.map((e,i)=><p key={i}>{new Date(e.created_at).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})} · {e.event.replaceAll("_"," ")}</p>)}
      <form action={save}><button name="action" value="revoke" className={button}>Sign out on all devices</button></form>
    </section>
    </>}
  </LiveShell>;
}
