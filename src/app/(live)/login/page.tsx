import { headers } from "next/headers";
import { siteOrigin } from "@/server/auth/production";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Card, CardBody } from "@/components/ui/card";
import { EmailForm } from "@/components/live/login-forms";
import { PublicFrame } from "@/components/live/public-frame";
import { getDb, isLocalDemo } from "@/server/db";
import { loginAvailable } from "@/server/db/readiness";
import { sessionUserId } from "@/server/session";
import { localOtpHarness } from "@/server/backend-mode";
import { AccountForm } from "@/components/live/account-form";
import { modes } from "@/lib/account-validation";

export async function generateMetadata() {
  return { title: (await getTranslations("live.login"))("title"), robots: { index: false } };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ mode?: string; error?:string; sent?:string;join?:string; changed?:string }> }) {
  const params=await searchParams;
  // OAuth verifier and session cookies must stay on the production origin.
  if (process.env.VERCEL_ENV==="production") {
    const target=new URL("/login",siteOrigin());
    if ((await headers()).get("host")?.toLowerCase()!==target.host) {
      for(const key of ["mode","join","error","sent","changed"] as const){
        const value=params[key];
        if(typeof value==="string" && /^[a-z0-9_-]{1,32}$/i.test(value)) target.searchParams.set(key,value);
      }
      redirect(target.href);
    }
  }
  if (!["forgot","reset"].includes(params.mode??"") && await sessionUserId()) {
    const role=params.join;
    redirect(role==="teacher"||role==="parent"||role==="admin"?"/live/join?role="+role:"/live");
  }
  const t = await getTranslations("live.login");
  const hosted = !localOtpHarness();
  const available = !hosted || (!isLocalDemo() && await loginAvailable(getDb));
  if (!localOtpHarness() || (await searchParams).mode !== "local-test") {
    const mode=modes.find(m=>m===params.mode && m!=="change")??"login";
    const googleError = params.error==="cancelled" ? "Google sign-in was cancelled. Choose an account to continue."
      : params.error==="expired" ? "This Google sign-in link expired or was opened in a different browser. Start again here."
      : "We couldn't finish Google sign-in. Try again or use your email.";
    return <PublicFrame>
      <h1 data-login-ready={hosted ? String(available) : undefined} className="font-display text-3xl font-bold tracking-tight text-navy sm:text-4xl">
        {({login:"Welcome back",register:"Create your account",forgot:"Forgot password?",reset:"Choose a new password",change:"Change password"})[mode]}
      </h1>
      <p className="mt-2 mb-6 text-body">
        {({login:"Sign in to your Skoolix account.",register:"Choose what you want to do after sign-up. No staff code is needed.",forgot:"Request help from a platform administrator. They must verify your identity independently.",reset:"Use the single-use token supplied privately by your administrator.",change:"Update your password."})[mode]}
      </p>
      {params.sent && <p role="status" className="mb-4 rounded-lg bg-teal-50 p-3 text-sm text-teal-800">If eligible, an administrator can now review your request.</p>}
      {params.changed && <p role="status" className="mb-4 text-teal-800">Password updated. Sign in again.</p>}
      {params.error && <p role="alert" className="mb-4 rounded-lg bg-danger-bg p-3 text-sm text-danger">{googleError}</p>}
      {available ? <AccountForm passwordSignup={!hosted || process.env.SKOOLIX_PASSWORD_SIGNUP==="1"} key={mode} mode={mode} join={params.join==="admin"?"admin":params.join==="teacher"?"teacher":params.join==="parent"?"parent":undefined} google={process.env.SKOOLIX_GOOGLE_ENABLED==="1"} /> : <p role="alert">{t("unavailable")}</p>}
    </PublicFrame>;
  }
  return (
    <PublicFrame>
      <h1 data-login-ready={hosted ? String(available) : undefined} className="font-display text-3xl font-bold text-navy">{t("title")}</h1>
      {!available ? <p role="alert" className="mt-4">{t("unavailable")}</p> : <>
      <p className="mt-2 text-lg text-body">{t("intro")}</p>
      {isLocalDemo() && <p className="mt-4 rounded-[var(--radius-md)] bg-warning-bg p-3 text-base text-ink">{t("localHint")}</p>}
      <Card className="mt-6">
        <CardBody>
          <EmailForm />
        </CardBody>
      </Card>
      </>}
    </PublicFrame>
  );
}
