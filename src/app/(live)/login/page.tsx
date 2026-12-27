import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Card, CardBody } from "@/components/ui/card";
import { EmailForm } from "@/components/live/login-forms";
import { PublicFrame } from "@/components/live/public-frame";
import { getDb, isLocalDemo } from "@/server/db";
import { loginAvailable } from "@/server/db/readiness";
import { sessionUserId } from "@/server/session";
import { localOtpHarness } from "@/server/backend-mode";
import { SignInScreen } from "../../(auth)/sign-in/sign-in-screen";

export async function generateMetadata() {
  return { title: (await getTranslations("live.login"))("title"), robots: { index: false } };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  if (await sessionUserId()) redirect("/live");
  const t = await getTranslations("live.login");
  const hosted = process.env.VERCEL_ENV === "production" || !isLocalDemo();
  const available = !hosted || (!isLocalDemo() && await loginAvailable(getDb));
  if (!localOtpHarness() || (await searchParams).mode !== "local-test") {
    return <PublicFrame><div data-login-ready={hosted ? String(available) : undefined}><SignInScreen /></div></PublicFrame>;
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
