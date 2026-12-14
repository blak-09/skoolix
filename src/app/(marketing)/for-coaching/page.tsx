import { Quote } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Faq } from "@/components/marketing/home/sections-b";
import { CardGrid, H2, PageCta, PageHero } from "@/components/marketing/page-parts";
import { Section } from "@/components/marketing/section";
import { pageMetadata } from "@/components/marketing/seo";

export const generateMetadata = () => pageMetadata("coaching", "/for-coaching");

type TT = { title: string; text: string };

export default async function CoachingPage() {
  const t = await getTranslations("mkt.coaching");
  return (
    <>
      <PageHero eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <Section labelledBy="feat-title">
        <H2 id="feat-title">{t("featuresTitle")}</H2>
        <CardGrid items={t.raw("features") as TT[]} />
      </Section>
      <Section tone="paper" labelledBy="quote-title">
        <div className="max-w-3xl">
          <div>
            <Quote className="size-8 text-s-accent" aria-hidden />
            <H2 id="quote-title">{t("quoteTitle")}</H2>
            <p className="mt-3 text-xl leading-relaxed text-s-text">{t("quoteText")}</p>
          </div>
        </div>
      </Section>
      <Faq ns="mkt.coaching.faq" tone="plain" />
      <PageCta />
    </>
  );
}
