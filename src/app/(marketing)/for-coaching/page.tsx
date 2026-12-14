import { Quote } from "lucide-react";
import { getTranslations } from "next-intl/server";
import parentPhone from "@/../public/samples/parent-phone.jpg";
import { Faq } from "@/components/marketing/home/sections-b";
import { CardGrid, H2, PageCta, PageHero } from "@/components/marketing/page-parts";
import { SampleImage } from "@/components/marketing/sample-image";
import { PlaceholderTag, Section } from "@/components/marketing/section";
import { pageMetadata } from "@/components/marketing/seo";

export const generateMetadata = () => pageMetadata("coaching", "/for-coaching");

type TT = { title: string; text: string };

export default async function CoachingPage() {
  const t = await getTranslations("mkt.coaching");
  const ex = await getTranslations("mkt.home.orgs.coaching");
  const tags = await getTranslations("mkt.tags");
  return (
    <>
      <PageHero eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")}>
        <div className="mt-8 flex flex-wrap items-center gap-2">
          <PlaceholderTag>{tags("sample")}</PlaceholderTag>
          <ul className="flex flex-wrap gap-2" aria-label={tags("sample")}>
            {(ex.raw("example") as string[]).map((e) => (
              <li key={e} className="rounded-full border border-teal-200 bg-teal-50 px-3 py-1.5 text-base font-semibold text-teal-900">
                {e}
              </li>
            ))}
          </ul>
        </div>
      </PageHero>
      <Section labelledBy="feat-title">
        <H2 id="feat-title">{t("featuresTitle")}</H2>
        <CardGrid items={t.raw("features") as TT[]} />
      </Section>
      <Section tone="paper" labelledBy="quote-title">
        <div className="grid items-center gap-10 md:grid-cols-[1.4fr_1fr]">
          <div>
            <Quote className="size-8 text-teal-700" aria-hidden />
            <H2 id="quote-title">{t("quoteTitle")}</H2>
            <p className="mt-3 text-xl leading-relaxed text-ink">{t("quoteText")}</p>
          </div>
          <div className="mx-auto w-full max-w-64">
            <h3 className="mb-3 text-lg font-semibold text-navy">{t("shotTitle")}</h3>
            <div className="rounded-[2rem] bg-navy p-2 shadow-raised">
              <SampleImage src={parentPhone} alt={t("shotAlt")} tag={tags("sample")} sizes="16rem" className="overflow-hidden rounded-[1.6rem]" />
            </div>
            <p className="mt-3 text-sm text-muted">{t("shotCaption")}</p>
          </div>
        </div>
      </Section>
      <Faq ns="mkt.coaching.faq" tone="plain" />
      <PageCta />
    </>
  );
}
