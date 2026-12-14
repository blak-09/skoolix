import { getTranslations } from "next-intl/server";
import { JoinWizard } from "./join-wizard";

export async function generateMetadata() {
  const t = await getTranslations("join");
  return { title: t("metaTitle"), robots: { index: false } };
}

export default function JoinPage() {
  return <JoinWizard />;
}
