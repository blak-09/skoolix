import {registerSchool,requestTeaching} from "@/server/school-access";
import {setFlowCookie} from "@/server/session";
import {ORG_COOKIE} from "@/server/viewer";
import {PrivateHistory} from "@/components/live/private-history";
import {StaffFields} from "@/components/live/staff-fields";
import {acceptPass} from "@/server/pilot";
import { schoolRole, roleNames } from "@/lib/account-validation";
import { School } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { getViewer } from "@/server/viewer";
import { asViewer } from "@/server/live";
import { getDb } from "@/server/db";
import { hitRateLimit } from "@/server/auth/rate-limit";
import { PRIVACY_NOTICE_VERSION } from "@/server/privacy";
import { signOut } from "../../login/actions";

const request = z.object({
  code:z.string().trim().toUpperCase().regex(/^[A-Z0-9]{6}$/),
  admission:z.string().trim().min(1).max(30),
  name:z.string().trim().min(2).max(120),
  relation:z.enum(["mother","father","guardian"]), consent:z.literal("on"),
});
async function join(form:FormData) {
  "use server";
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  const result = request.safeParse(Object.fromEntries(form));
  if (!result.success || !await hitRateLimit(await getDb(),"join:"+viewer.userId,10,3600))
    redirect("/live/join?error=1");
  const x = result.data;
  try {
    await asViewer(viewer,async tx=>{
      await tx.query("select public.accept_notice_by_code($1,$2,false,false)",[x.code,PRIVACY_NOTICE_VERSION]);
      await tx.query("select public.request_parent_link($1,$2,$3,$4,null)",[x.code,x.admission,x.relation,x.name]);
    });
  } catch {
    redirect("/live/join?error=1");
  }
  redirect("/live/parent");
}

async function checkInvitation(form:FormData) {
  "use server";
  const viewer=await getViewer();
  if(!viewer) redirect("/login");
  const role=schoolRole.safeParse(form.get("role"));
  if(!role.success || role.data==="parent") redirect("/live/join");
  const path="/live/join?role="+role.data;
  if(!await hitRateLimit(await getDb(),"invitations:"+viewer.userId,10,600)) redirect(path+"&check=limited");
  try {
    await (await getDb()).asSystem(tx=>acceptPass(tx,viewer.userId,form.get("activation"),Object.fromEntries(form)));
  } catch { redirect(path+"&check=failed"); }
  redirect("/live");
}

async function schoolAction(form:FormData){
  "use server";
  const viewer=await getViewer();
  if(!viewer)redirect("/login");
  const create=form.get("action")==="create";
  const path="/live/join?role="+(create?"admin":"teacher");
  const db=await getDb();
  if(!await hitRateLimit(db,"school-access:"+viewer.userId,10,3600))redirect(path+"&check=limited");
  try{
    if(create){
      const org=await db.asSystem(tx=>registerSchool(tx,viewer.userId,Object.fromEntries(form)));
      await setFlowCookie(ORG_COOKIE,org.id,8*3600);
    }else{
      await db.asSystem(tx=>requestTeaching(tx,viewer.userId,form.get("code")));
    }
  }catch{redirect(path+"&check=failed");}
  redirect(create?"/live/admin":path);
}

export default async function Join({searchParams}:{searchParams:Promise<{error?:string;role?:string;check?:string}>}) {
  const viewer=await getViewer();
  if (!viewer) redirect("/login");
  const params=await searchParams;
  const picked=schoolRole.safeParse(params.role);
  const [last]=picked.success||params.error?[]:await (await getDb()).asSystem(tx=>tx.query<{event:string}>(
    "select event from private.activity where actor=$1 and event in ('interest_teacher','interest_admin','interest_parent') order by id desc limit 1",[viewer.userId]));
  const preference=schoolRole.safeParse(last?.event.slice(9));
  const role=params.error?"parent":picked.success?picked.data:preference.success?preference.data:null;
  if(role==="admin" && viewer.memberships.some(m=>m.role==="admin")) redirect("/live/admin");
  const requests=role==="teacher"?await asViewer(viewer,tx=>tx.query<{name:string;status:string}>("select * from public.my_teaching_requests()")):[];
  const t = await getTranslations("live.family");
  const field="block min-h-11 w-full rounded-lg border border-line bg-surface px-3";
  return <main id="main" className="mx-auto max-w-xl px-4 py-8">
    <PrivateHistory/>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <Link href="/live/account" className="font-semibold text-teal-700 underline">Account settings</Link>
      <form action={signOut}><button className="min-h-11 underline">{(await getTranslations("live"))("signOut")}</button></form>
    </div>
    <div className="rounded-2xl bg-navy p-6 text-white">
      <School aria-hidden className="mb-3 text-orange" size={32}/>
      <h1 className="font-display text-2xl font-bold">Connect to your school</h1>
      <p className="mt-2 break-all text-slate-200">Signed in as {viewer.email}</p>
      {(viewer.memberships.length>0||viewer.isPlatformAdmin) && <Link href="/live" className="mt-3 inline-flex font-semibold underline">Open dashboard</Link>}
    </div>
    <section className="mt-5 rounded-2xl bg-white p-5 shadow-card">
      <h2 className="font-semibold text-navy">Choose your access type</h2>
      <nav aria-label="School access type" className="my-4 grid grid-cols-3 gap-2">
        {schoolRole.options.map(key=><Link key={key} href={"/live/join?role="+key} aria-current={role===key?"page":undefined}
          className={"grid min-h-12 place-items-center rounded-xl border text-sm font-semibold "+(role===key?"border-teal bg-teal text-white":"border-slate-300 hover:bg-teal-50")}>{roleNames[key]}</Link>)}
      </nav>
      {!role && <p>Create your school as an admin, or use a school code to join as a teacher or parent.</p>}
      {params.check && <p role="alert" className="mb-4 text-danger">{params.check==="limited"?"Too many attempts. Try again later.":role==="teacher"?"Check the school code and any pending requests.":"Could not continue. Check your details or open your existing dashboard."}</p>}
      {role==="admin" && <form action={schoolAction} className="grid gap-4">
        <h2 className="text-xl font-bold">Register a school</h2>
        <p>You will manage this new institution. Share its six-character code with teachers and parents.</p>
        <label>School or coaching centre name<input name="name" minLength={2} maxLength={120} required className={field}/></label>
        <label>Institution type<select name="type" className={field}><option value="school">School</option><option value="coaching">Coaching centre</option></select></label>
        <button name="action" value="create" className="min-h-12 rounded-xl bg-navy text-white">Create school</button>
      </form>}
      {role==="teacher" && <form action={schoolAction} className="grid gap-4">
        <h2 className="text-xl font-bold">Join as a teacher</h2>
        {requests.map((r,i)=><p role="status" key={i}>{r.name} · {r.status==="pending"?"Waiting for admin approval":r.status}</p>)}
        <p>Ask the admin for the school code. They will assign your class and subject.</p>
        <label>School code<input required name="code" pattern="[A-Za-z0-9]{6}" maxLength={6} className={field}/></label>
        <button name="action" value="teacher" className="min-h-12 rounded-xl bg-navy text-white">Request teacher access</button>
      </form>}
      {role && role!=="parent" && <details className="mt-6">
        <summary>Already received a private invitation?</summary>
        <form action={checkInvitation}><StaffFields/><input type="hidden" name="role" value={role}/><button className="min-h-12 w-full rounded-xl bg-navy text-white">Activate invitation</button></form>
      </details>}
      {role==="parent" && <>
    <h2 className="text-2xl font-bold">{t("request")}</h2>
    <p className="my-3">{t("notice")}</p>
    {(await searchParams).error && <p role="alert">{t("failed")}</p>}
    <form action={join} className="grid gap-4">
      <label>{t("name")}<input required name="name" defaultValue={viewer.fullName??""} maxLength={120} className={field} /></label>
      <label>{t("code")}<input required name="code" minLength={6} pattern="[A-Za-z0-9]{6}" maxLength={6} className={field} /></label>
      <label>{t("admission")}<input required name="admission" maxLength={30} className={field} /></label>
      <label>{t("relation")}<select name="relation" className={field}>
        {(["mother","father","guardian"] as const).map(k=><option key={k} value={k}>{t(k)}</option>)}
      </select></label>
      <Link className="underline" href="/privacy" target="_blank">{t("privacy")}</Link>
      <label><input type="checkbox" name="consent" required /> {t("consent")}</label>
      <button className="min-h-11 rounded-lg bg-navy text-white">{t("request")}</button>
    </form>
      </>}
    </section>
  </main>;
}
