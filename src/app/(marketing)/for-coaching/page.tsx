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
              <li key={e} className="rounded-full border border-s-accent/40 bg-s-accent/10 px-3 py-1.5 text-base font-semibold text-s-text">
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
            <Quote className="size-8 text-s-accent" aria-hidden />
            <H2 id="quote-title">{t("quoteTitle")}</H2>
            <p className="mt-3 text-xl leading-relaxed text-s-text">{t("quoteText")}</p>
          </div>
          <div className="mx-auto w-full max-w-64">
            <h3 className="mb-3 text-lg font-semibold text-s-text">{t("shotTitle")}</h3>
            <div className="rounded-[2rem] bg-[#03060D] p-2 shadow-[0_40px_90px_-30px_rgb(43_184_196/0.45)] ring-1 ring-white/15">
              <SampleImage src={parentPhone} alt={t("shotAlt")} tag={tags("sample")} sizes="16rem" className="overflow-hidden rounded-[1.6rem]" />
            </div>
            <p className="mt-3 text-sm text-s-muted">{t("shotCaption")}</p>
          </div>
        </div>
      </Section>
      <Faq ns="mkt.coaching.faq" tone="plain" />
      <PageCta />
    </>
  );
}
