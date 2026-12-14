import { getTranslations } from "next-intl/server";
import { CardGrid, H2, PageCta, PageHero } from "@/components/marketing/page-parts";
import { Section } from "@/components/marketing/section";
import { pageMetadata } from "@/components/marketing/seo";

export const generateMetadata = () => pageMetadata("about", "/about");

type TT = { title: string; text: string };

export default async function AboutPage() {
  const t = await getTranslations("mkt.about");
  return (
    <>
      <PageHero eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <Section labelledBy="story-title">
        <div className="max-w-3xl">
          <H2 id="story-title">{t("storyTitle")}</H2>
          {(t.raw("story") as string[]).map((p) => (
            <p key={p} className="mt-4 text-lg leading-relaxed text-s-muted">
              {p}
            </p>
          ))}
        </div>
      </Section>
      <Section tone="paper" labelledBy="values-title">
        <H2 id="values-title">{t("valuesTitle")}</H2>
        <CardGrid items={t.raw("values") as TT[]} cols={2} />
        <div className="mt-12 max-w-3xl">
          <H2>{t("whereTitle")}</H2>
          <p className="mt-3 text-lg text-s-muted">{t("where")}</p>
        </div>
      </Section>
      <PageCta />
    </>
  );
}
