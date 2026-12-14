import { getTranslations } from "next-intl/server";
import { Faq } from "@/components/marketing/home/sections-b";
import { CardGrid, H2, PageCta, PageHero } from "@/components/marketing/page-parts";
import { Section } from "@/components/marketing/section";
import { pageMetadata } from "@/components/marketing/seo";

export const generateMetadata = () => pageMetadata("schools", "/for-schools");

type TT = { title: string; text: string };

export default async function SchoolsPage() {
  const t = await getTranslations("mkt.schools");
  const start = t.raw("start") as TT[];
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
      <Section tone="paper" labelledBy="start-title">
        <H2 id="start-title">{t("startTitle")}</H2>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {start.map((s, i) => (
            <li key={s.title} className="s-glass p-6">
              <span className="s-grad-text font-display text-4xl font-bold">{i + 1}</span>
              <h3 className="mt-1 text-lg font-semibold text-s-text">{s.title}</h3>
              <p className="mt-1 text-s-muted">{s.text}</p>
            </li>
          ))}
        </ul>
      </Section>
      <Faq ns="mkt.schools.faq" tone="plain" />
      <PageCta />
    </>
  );
}
