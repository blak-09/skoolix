import { getTranslations } from "next-intl/server";
import { PublicShell } from "@/components/public-shell";
import { LinkButton } from "@/components/ui/basics";

export default async function NotFound() {
  const t = await getTranslations("states");
  return (
    <PublicShell>
      <h1 className="text-2xl font-bold">{t("notFoundTitle")}</h1>
      <p className="mt-2 text-base text-muted">{t("notFoundBody")}</p>
      <div className="mt-6">
        <LinkButton href="/home">{t("goHome")}</LinkButton>
      </div>
    </PublicShell>
  );
}
