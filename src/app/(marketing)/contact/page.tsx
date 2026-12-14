import { CheckCircle2, Lock } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { DemoForm, type DemoFormText } from "@/components/marketing/demo-form";
import { H2 } from "@/components/marketing/page-parts";
import { SectionHeading } from "@/components/marketing/section";
import { pageMetadata } from "@/components/marketing/seo";

export const generateMetadata = () => pageMetadata("contact", "/contact");

export default async function ContactPage() {
  const t = await getTranslations("mkt.contact");
  const f = await getTranslations("mkt");
  const locale = await getLocale();
  return (
    <div className="mx-auto grid max-w-6xl gap-12 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[1fr_1.4fr]">
      <div>
        <SectionHeading as="h1" id="page-title" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
        <div className="mt-10">
          <H2>{t("expectTitle")}</H2>
          <ol className="mt-4 space-y-3">
            {(t.raw("expect") as string[]).map((e) => (
              <li key={e} className="flex gap-3 text-[17px] text-ink">
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-teal-700" aria-hidden /> {e}
              </li>
            ))}
          </ol>
          <p className="mt-8 flex gap-2 text-sm text-muted">
            <Lock className="size-4 shrink-0" aria-hidden /> {t("privacyNote")}
          </p>
        </div>
      </div>
      <div className="rounded-[1.5rem] border border-line bg-surface p-6 shadow-card sm:p-8">
        <DemoForm text={f.raw("form") as DemoFormText} defaultLanguage={locale === "hi" ? "hi" : "en"} />
      </div>
    </div>
  );
}
