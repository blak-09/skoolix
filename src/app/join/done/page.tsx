import { getTranslations } from "next-intl/server";
import { PublicShell } from "@/components/public-shell";
import { LinkButton, Notice } from "@/components/ui/basics";

export async function generateMetadata() {
  return { title: (await getTranslations("join"))("doneTitle") };
}

export default async function JoinDone() {
  const t = await getTranslations("join");
  return (
    <PublicShell>
      <div role="status">
        <h1 className="text-2xl font-bold">{t("doneTitle")}</h1>
        <p className="mt-2 text-base">{t("doneBody")}</p>
      </div>
      <div className="mt-4">
        <Notice>{t("doneOtherParent")}</Notice>
      </div>
      <div className="mt-6">
        <LinkButton href="/parent">{t("goHome")}</LinkButton>
      </div>
    </PublicShell>
  );
}
