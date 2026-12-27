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

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ mode?: string; error?:string; sent?:string; changed?:string }> }) {
  const params=await searchParams;
  if (!["forgot","reset"].includes(params.mode??"") && await sessionUserId()) redirect("/live");
  const t = await getTranslations("live.login");
  const hosted = !localOtpHarness();
  const available = !hosted || (!isLocalDemo() && await loginAvailable(getDb));
  if (!localOtpHarness() || (await searchParams).mode !== "local-test") {
    const mode=modes.find(m=>m===params.mode && m!=="change")??"login";
    return <PublicFrame>
      <h1 data-login-ready={hosted ? String(available) : undefined} className="text-3xl font-bold text-navy">{({login:"Welcome back",register:"Create your account",forgot:"Forgot password?",reset:"Choose a new password",verify:"Verify your email",change:"Change password"})[mode]}</h1>
      {params.sent && <p role="status">If eligible, you will receive a code by email. Check your spam folder too.</p>}
      {params.changed && <p role="status">Password updated. Sign in again.</p>}
      {params.error && <p role="alert">Sign-in could not be completed. Please try again.</p>}
      {available ? <Card className="mt-6"><CardBody><AccountForm key={mode} mode={mode} google={process.env.SKOOLIX_GOOGLE_ENABLED==="1"} /></CardBody></Card> : <p role="alert">{t("unavailable")}</p>}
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
