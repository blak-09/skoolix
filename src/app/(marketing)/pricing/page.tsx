import { CheckCircle2, IndianRupee } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { DemoForm, type DemoFormText } from "@/components/marketing/demo-form";
import { CardGrid, H2, PageHero } from "@/components/marketing/page-parts";
import { Section } from "@/components/marketing/section";
import { pageMetadata } from "@/components/marketing/seo";

export const generateMetadata = () => pageMetadata("pricing", "/pricing");

type TT = { title: string; text: string };

export default async function PricingPage() {
  const t = await getTranslations("mkt.pricing");
  const m = await getTranslations("mkt");
  const locale = await getLocale();
  return (
    <>
      <PageHero eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <Section labelledBy="incl-title">
        <div className="grid gap-10 lg:grid-cols-2">
          <div className="rounded-[1.5rem] bg-navy p-8 text-navy-100" data-on-dark="">
            <IndianRupee className="size-9 text-orange" aria-hidden />
            <h2 id="incl-title" className="mt-3 font-display text-2xl font-bold text-white">
              {t("includesTitle")}
            </h2>
            <ul className="mt-5 space-y-3">
              {(t.raw("includes") as string[]).map((i) => (
                <li key={i} className="flex gap-3">
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-orange" aria-hidden /> {i}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <H2>{t("howTitle")}</H2>
            <CardGrid items={t.raw("how") as TT[]} cols={2} />
            <div className="mt-6 rounded-[var(--radius-lg)] bg-teal-50 p-5">
              <h3 className="text-lg font-semibold text-navy">{t("pilotTitle")}</h3>
              <p className="mt-1 text-ink">{t("pilot")}</p>
            </div>
          </div>
        </div>
      </Section>
      <Section tone="paper" id="quote" labelledBy="quote-title">
        <div className="mx-auto max-w-3xl rounded-[1.5rem] bg-surface p-6 shadow-card sm:p-8">
          <H2 id="quote-title">{t("formTitle")}</H2>
          <div className="mt-6">
            <DemoForm text={m.raw("form") as DemoFormText} variant="quote" defaultLanguage={locale === "hi" ? "hi" : "en"} />
          </div>
        </div>
      </Section>
    </>
  );
}
