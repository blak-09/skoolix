import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Card, CardBody } from "@/components/ui/card";
import { EmailForm } from "@/components/live/login-forms";
import { PublicFrame } from "@/components/live/public-frame";
import { isLocalDemo } from "@/server/db";
import { sessionUserId } from "@/server/session";

export async function generateMetadata() {
  return { title: (await getTranslations("live.login"))("title"), robots: { index: false } };
}

export default async function LoginPage() {
  if (await sessionUserId()) redirect("/live");
  const t = await getTranslations("live.login");
  return (
    <PublicFrame>
      <h1 className="font-display text-3xl font-bold text-navy">{t("title")}</h1>
      <p className="mt-2 text-lg text-body">{t("intro")}</p>
      {isLocalDemo() && <p className="mt-4 rounded-[var(--radius-md)] bg-warning-bg p-3 text-base text-ink">{t("localHint")}</p>}
      <Card className="mt-6">
        <CardBody>
          <EmailForm />
        </CardBody>
      </Card>
    </PublicFrame>
  );
}
