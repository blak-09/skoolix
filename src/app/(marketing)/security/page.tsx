import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { CardGrid, H2, PageCta, PageHero } from "@/components/marketing/page-parts";
import { PlaceholderTag, Section } from "@/components/marketing/section";
import { pageMetadata } from "@/components/marketing/seo";

export const generateMetadata = () => pageMetadata("securityPage", "/security");

type TT = { title: string; text: string };

export default async function SecurityPage() {
  const t = await getTranslations("mkt.securityPage");
  const tags = await getTranslations("mkt.tags");
  return (
    <>
      <PageHero eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <Section labelledBy="rules-title">
        <H2 id="rules-title">{t("principlesTitle")}</H2>
        <CardGrid items={t.raw("principles") as TT[]} />
      </Section>
      <Section tone="paper" labelledBy="data-title">
        <H2 id="data-title">{t("dataTitle")}</H2>
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <ul className="space-y-3 rounded-[var(--radius-lg)] bg-surface p-6 shadow-card">
            {(t.raw("collect") as string[]).map((c) => (
              <li key={c} className="flex gap-3 text-ink">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-teal-700" aria-hidden /> {c}
              </li>
            ))}
          </ul>
          <ul className="space-y-3 rounded-[var(--radius-lg)] bg-surface p-6 shadow-card">
            {(t.raw("notCollect") as string[]).map((c) => (
              <li key={c} className="flex gap-3 text-ink">
                <XCircle className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden /> {c}
              </li>
            ))}
          </ul>
        </div>
      </Section>
      <Section labelledBy="consent-title">
        <div className="grid gap-10 md:grid-cols-2">
          {[
            ["consentTitle", "consent"],
            ["roleTitle", "role"],
            ["retentionTitle", "retention"],
            ["reportTitle", "report"],
          ].map(([h, b], i) => (
            <div key={h}>
              <H2 id={i === 0 ? "consent-title" : undefined}>{t(h)}</H2>
              <p className="mt-3 text-[17px] leading-relaxed text-body">{t(b)}</p>
            </div>
          ))}
        </div>
        <p className="mt-10 flex flex-wrap items-center gap-2 rounded-[var(--radius-lg)] border border-warning-border bg-warning-bg p-4 text-ink">
          <AlertTriangle className="size-5 text-warning" aria-hidden />
          <PlaceholderTag>{tags("draft")}</PlaceholderTag> {t("legalNote")}
        </p>
      </Section>
      <PageCta />
    </>
  );
}
