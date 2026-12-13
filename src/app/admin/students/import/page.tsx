import { getTranslations } from "next-intl/server";
import { requireArea } from "@/lib/area";
import { Card, PageHeader } from "@/components/ui/basics";
import { ImportWizard } from "./import-wizard";

export async function generateMetadata() {
  return { title: (await getTranslations("csv"))("title") };
}

export default async function ImportPage() {
  if (!(await requireArea("admin"))) return null;
  const t = await getTranslations("csv");
  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      <Card title={t("formatTitle")} className="mb-6">
        <p className="text-base">{t("formatBody")}</p>
        <pre className="mt-3 overflow-x-auto rounded-lg bg-cream p-3 font-mono text-sm">
          {"admission_no,student_name,class,roll_no\nS-1001,Aarav Gupta,8 B,1\nS-1002,Diya Singh,8 B,2"}
        </pre>
        <a href="/sample-students.csv" download className="mt-3 inline-flex min-h-11 items-center font-semibold text-teal underline underline-offset-4">
          {t("downloadSample")}
        </a>
      </Card>
      <ImportWizard />
    </>
  );
}
