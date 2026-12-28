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

export default async function Join({searchParams}:{searchParams:Promise<{error?:string}>}) {
  const viewer=await getViewer();
  if (!viewer) redirect("/login");
  const t = await getTranslations("live.family");
  const field="block min-h-11 w-full rounded-lg border border-line bg-surface px-3";
  return <main id="main" className="mx-auto max-w-xl px-4 py-8">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <Link href="/live/account" className="font-semibold text-teal-700 underline">Account settings</Link>
      <form action={signOut}><button className="min-h-11 underline">{(await getTranslations("live"))("signOut")}</button></form>
    </div>
    <div className="rounded-2xl bg-navy p-6 text-white">
      <School aria-hidden className="mb-3 text-orange" size={32}/>
      <p className="font-display text-2xl font-bold">You&apos;re signed in</p>
      <p className="mt-2 text-slate-200">Parents can request access below using the school code and admission number.</p>
      <p className="mt-3 text-slate-200">Teacher or administrator? Ask your school to invite the email you used to sign in. Then sign out and sign back in.</p>
    </div>
    <section className="mt-5 rounded-2xl bg-white p-6 shadow-card">
    <h1 className="text-2xl font-bold">{t("request")}</h1>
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
    </section>
  </main>;
}
