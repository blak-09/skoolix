import { getTranslations } from "next-intl/server";
import teacherReview from "@/../public/samples/teacher-review.jpg";
import { Faq } from "@/components/marketing/home/sections-b";
import { SampleImage } from "@/components/marketing/sample-image";
import { CardGrid, H2, PageCta, PageHero } from "@/components/marketing/page-parts";
import { Section } from "@/components/marketing/section";
import { pageMetadata } from "@/components/marketing/seo";

export const generateMetadata = () => pageMetadata("schools", "/for-schools");

type TT = { title: string; text: string };

export default async function SchoolsPage() {
  const t = await getTranslations("mkt.schools");
  const start = t.raw("start") as TT[];
  const tags = await getTranslations("mkt.tags");
  return (
    <>
      <PageHero eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <Section labelledBy="pain-title">
        <H2 id="pain-title">{t("painTitle")}</H2>
        <CardGrid items={t.raw("pains") as TT[]} />
      </Section>
      <Section tone="paper" labelledBy="feat-title">
        <H2 id="feat-title">{t("featuresTitle")}</H2>
        <CardGrid items={t.raw("features") as TT[]} />
      </Section>
      <Section labelledBy="shot-title">
        <H2 id="shot-title">{t("shotTitle")}</H2>
        <SampleImage src={teacherReview} alt={t("shotAlt")} tag={tags("sample")} caption={t("shotCaption")} sizes="(min-width: 1152px) 72rem, 95vw" className="mt-6 [&>img]:rounded-[var(--radius-lg)] [&>img]:shadow-raised [&>img]:ring-1 [&>img]:ring-line" />
      </Section>
      <Section tone="paper" labelledBy="start-title">
        <H2 id="start-title">{t("startTitle")}</H2>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {start.map((s, i) => (
            <li key={s.title} className="rounded-[var(--radius-lg)] bg-paper p-6">
              <span className="font-display text-4xl font-bold text-orange-600">{i + 1}</span>
              <h3 className="mt-1 text-lg font-semibold text-navy">{s.title}</h3>
              <p className="mt-1 text-body">{s.text}</p>
            </li>
          ))}
        </ul>
      </Section>
      <Faq ns="mkt.schools.faq" tone="plain" />
      <PageCta />
    </>
  );
}
