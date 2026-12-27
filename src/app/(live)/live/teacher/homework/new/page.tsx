import { websiteAiConfig } from "@/lib/ai/config";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { WorkForm } from "@/components/live/work-form";
import { teachOptions } from "@/server/data/checking";
import { asViewer, liveArea } from "@/server/live";

export async function generateMetadata() {
  return { title: (await getTranslations("live.teacher"))("newHomeworkTitle"), robots: { index: false } };
}

export default async function NewWork() {
  const area = await liveArea("teacher");
  if (!area) return null; // the layout already says "no access"
  const t = await getTranslations("live.teacher");
  const options = await asViewer(area.viewer, (tx) => teachOptions(tx, area.org.org_id));
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  return (
    <>
      <Link href="/live/teacher" className="inline-flex min-h-11 items-center font-semibold text-brand-700">← {t("back")}</Link>
      <h1 className="mb-4 font-display text-3xl font-bold text-navy">{t("newHomeworkTitle")}</h1>
      <WorkForm aiEnabled={!!websiteAiConfig()} kind="homework" options={options} today={today} />
    </>
  );
}
