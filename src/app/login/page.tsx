import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PublicShell } from "@/components/public-shell";
import { ActionForm, Field, SubmitButton } from "@/components/ui/form";
import { Notice } from "@/components/ui/basics";
import { sessionUserId } from "@/lib/session";
import { isLocalDemo } from "@/lib/db";
import { sendCode } from "./actions";

export async function generateMetadata() {
  return { title: (await getTranslations("login"))("title") };
}

export default async function LoginPage() {
  if (await sessionUserId()) redirect("/home");
  const t = await getTranslations("login");
  return (
    <PublicShell>
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <p className="mt-1 text-base text-muted">{t("intro")}</p>
      {isLocalDemo() && (
        <div className="mt-4">
          <Notice>{t("demoHint")}</Notice>
        </div>
      )}
      <div className="mt-6 rounded-xl border border-line bg-paper p-5">
        <ActionForm action={sendCode}>
          <Field name="email" type="email" label={t("email")} autoComplete="email" inputMode="email" required autoFocus />
          <SubmitButton>{t("sendCode")}</SubmitButton>
        </ActionForm>
      </div>
      <p className="mt-6 text-base">
        {t("parentNew")}{" "}
        <Link href="/join" className="font-semibold text-teal underline underline-offset-4">
          {t("joinWithCode")}
        </Link>
      </p>
    </PublicShell>
  );
}
