import { Quote } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { CardGrid, H2, PageCta, PageHero } from "@/components/marketing/page-parts";
import { Section } from "@/components/marketing/section";
import { pageMetadata } from "@/components/marketing/seo";

export const generateMetadata = () => pageMetadata("coaching", "/for-coaching");

type TT = { title: string; text: string };

export default async function CoachingPage() {
  const t = await getTranslations("mkt.coaching");
  const ex = await getTranslations("mkt.home.orgs.coaching");
  return (
    <>
      <PageHero eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")}>
        <ul className="mt-8 flex flex-wrap gap-2">
          {(ex.raw("example") as string[]).map((e) => (
            <li key={e} className="rounded-full border border-teal-200 bg-teal-50 px-3 py-1.5 text-sm font-semibold text-teal-900">
              {e}
            </li>
          ))}
        </ul>
      </PageHero>
      <Section labelledBy="feat-title">
        <H2 id="feat-title">{t("featuresTitle")}</H2>
        <CardGrid items={t.raw("features") as TT[]} />
      </Section>
      <Section tone="paper" labelledBy="quote-title">
        <div className="max-w-3xl">
          <Quote className="size-8 text-teal-700" aria-hidden />
          <H2 id="quote-title">{t("quoteTitle")}</H2>
          <p className="mt-3 text-xl leading-relaxed text-ink">{t("quoteText")}</p>
        </div>
      </Section>
      <PageCta />
    </>
  );
}
