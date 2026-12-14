import { getTranslations } from "next-intl/server";
import { H2, PageCta, PageHero, StepList } from "@/components/marketing/page-parts";
import { CheckList, Section } from "@/components/marketing/section";
import { pageMetadata } from "@/components/marketing/seo";

export const generateMetadata = () => pageMetadata("product", "/product");

type TT = { title: string; text: string };

export default async function ProductPage() {
  const t = await getTranslations("mkt.product");
  return (
    <>
      <PageHero eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <Section labelledBy="hw-title">
        <div className="grid gap-12 lg:grid-cols-2">
          <div>
            <H2 id="hw-title">{t("homeworkTitle")}</H2>
            <StepList steps={t.raw("homeworkSteps") as TT[]} />
          </div>
          <div>
            <H2>{t("testsTitle")}</H2>
            <StepList steps={t.raw("testsSteps") as TT[]} />
          </div>
        </div>
      </Section>
      <Section tone="paper" labelledBy="control-title">
        <div className="grid gap-12 lg:grid-cols-2">
          <div>
            <H2 id="control-title">{t("controlTitle")}</H2>
            <CheckList items={t.raw("control") as string[]} className="mt-6 text-[17px] text-ink" />
          </div>
          <div>
            <H2>{t("alertsTitle")}</H2>
            <CheckList items={t.raw("alerts") as string[]} className="mt-6 text-[17px] text-ink" />
          </div>
        </div>
        <div className="mt-12 rounded-[var(--radius-lg)] bg-surface p-6 shadow-card">
          <H2>{t("subjectsTitle")}</H2>
          <p className="mt-3 max-w-3xl text-[17px] text-body">{t("subjectsText")}</p>
        </div>
      </Section>
      <PageCta />
    </>
  );
}
