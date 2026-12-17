import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { WorkPage } from "@/components/live/work-page";
import { homeworkDetail } from "@/server/data/checking";
import { asViewer, liveArea } from "@/server/live";

export async function generateMetadata() {
  return { title: (await getTranslations("live.teacher"))("title"), robots: { index: false } };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const area = await liveArea("teacher");
  if (!area) return null; // the layout already says "no access"
  // RLS: another school's or another teacher's work comes back empty, so it is "not found".
  const work = await asViewer(area.viewer, (tx) => homeworkDetail(tx, id));
  if (!work) notFound();
  return <WorkPage kind="homework" work={work} />;
}
