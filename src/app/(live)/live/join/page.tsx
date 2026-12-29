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

export default async function Join({searchParams}:{searchParams:Promise<{error?:string;role?:string;check?:string}>}) {
  const viewer=await getViewer();
  if (!viewer) redirect("/login");
  const params=await searchParams;
  const picked=schoolRole.safeParse(params.role);
  const [last]=await (await getDb()).asSystem(tx=>tx.query<{event:string}>(
    "select event from private.activity where actor=$1 and event in ('interest_teacher','interest_admin','interest_parent') order by id desc limit 1",[viewer.userId]));
  const preference=schoolRole.safeParse(last?.event.slice(9));
  const role=params.error?"parent":picked.success?picked.data:preference.success?preference.data:null;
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
      <Link href="/register-school" className="mb-5 block rounded-xl bg-teal-50 p-4 text-teal-900">
        <strong>Register a school</strong>
        <span className="mt-1 block text-sm">No code required. After verification, the school admin can invite teachers and approve parent requests.</span>
      </Link>
      <h2 className="font-semibold text-navy">Choose your access type</h2>
      <nav aria-label="School access type" className="my-4 grid grid-cols-3 gap-2">
        {schoolRole.options.map(key=><Link key={key} href={"/live/join?role="+key} aria-current={role===key?"page":undefined}
          className={"grid min-h-12 place-items-center rounded-xl border text-sm font-semibold "+(role===key?"border-teal bg-teal text-white":"border-slate-300 hover:bg-teal-50")}>{roleNames[key]}</Link>)}
      </nav>
      {!role && <p>Choose Teacher or Admin to activate an invitation. Parents can request access with a school code.</p>}
      {role && role!=="parent" && <>
        <h2 className="text-xl font-bold">{roleNames[role]} invitation</h2>
        <p className="my-3">{role==="teacher"?"Ask your school admin to invite your sign-in email as a teacher.":"Ask the Skoolix platform administrator to invite your sign-in email as a school admin."} Selecting this option does not grant access.</p>
        {params.check && <p role="status" className="mb-3 rounded-xl bg-teal-50 p-3 text-teal-800">{params.check==="waiting"?"No active invitation for this role. Check the invited email with your school.":params.check==="limited"?"Too many checks. Try again in ten minutes.":"The code is invalid, expired, already used or for another account. Contact the issuing administrator."}</p>}
        <form action={checkInvitation}><StaffFields/><input type="hidden" name="role" value={role}/><button className="min-h-12 w-full rounded-xl bg-navy text-white">Activate invitation</button></form>

      </>}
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
