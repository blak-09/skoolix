import { getTranslations } from "next-intl/server";
import { LoadingSkeleton } from "@/components/loading-skeleton";

export default async function Loading() {
  const t = await getTranslations("states");
  return <LoadingSkeleton label={t("loading")} />;
}
