import { isLocalDemo } from "@/server/db";
import { localOtpHarness } from "@/server/backend-mode";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Card, CardBody } from "@/components/ui/card";
import { CodeForm } from "@/components/live/login-forms";
import { PublicFrame } from "@/components/live/public-frame";
import { readFlowCookie } from "@/server/session";

export async function generateMetadata() {
  return { title: (await getTranslations("live.login"))("verifyTitle"), robots: { index: false } };
}

export default async function VerifyPage() {
  if (!localOtpHarness()) redirect("/login");
  const email = await readFlowCookie("skx_login_email");
  if (!email) redirect("/login");
  const devCode = isLocalDemo() ? await readFlowCookie("skx_dev_code") : null;
  const t = await getTranslations("live.login");
  return (
    <PublicFrame>
      <h1 className="font-display text-3xl font-bold text-navy">{t("verifyTitle")}</h1>
      <p className="mt-2 text-lg text-body">{t("verifyIntro", { email })}</p>
      {devCode && (
        <p className="mt-4 rounded-[var(--radius-md)] bg-warning-bg p-3 text-base text-ink">
          {t("localCode")} <strong data-testid="dev-code" className="font-mono text-lg tracking-widest">{devCode}</strong>
        </p>
      )}
      <Card className="mt-6">
        <CardBody>
          <CodeForm />
        </CardBody>
      </Card>
      <Link href="/login" className="mt-6 inline-flex min-h-11 items-center text-base font-semibold text-brand-700 underline underline-offset-4">
        {t("otherEmail")}
      </Link>
    </PublicFrame>
  );
}
