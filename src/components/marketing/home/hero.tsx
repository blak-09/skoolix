import { CheckCircle2, PlayCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PillLink, Stage, StageBadge, StageHeading } from "../stage";
import { HeroShowcase, type ShowcaseText } from "./hero-showcase";

export async function Hero() {
  const t = await getTranslations("mkt.home.hero");
  const ts = await getTranslations("mkt.home");
  const tags = await getTranslations("mkt.tags");
  return (
    <Stage labelledBy="hero-title" width="max-w-6xl" className="pb-16 sm:pb-24">
      <div className="text-center">
        <StageHeading
          as="h1"
          id="hero-title"
          badge={<StageBadge label={t("badgeLabel")}>{t("badgeText")}</StageBadge>}
          title={t("titleMain")}
          accent={t("titleAccent")}
          lead={t("lead")}
        />
        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <PillLink href="/contact" size="lg">
            {t("ctaDemo")}
          </PillLink>
          <PillLink href="#live-demo" variant="secondary" size="lg" icon={<PlayCircle aria-hidden className="size-5" />}>
            {t("ctaSee")}
          </PillLink>
        </div>
        <p className="mx-auto mt-6 flex max-w-xl items-center justify-center gap-2 text-base text-s-muted">
          <CheckCircle2 className="size-5 shrink-0 text-s-accent" aria-hidden />
          {t("note")}
        </p>
      </div>

      <div className="mt-10 sm:mt-14">
        <HeroShowcase text={{ ...(ts.raw("showcase") as Omit<ShowcaseText, "sampleTag">), sampleTag: tags("sample") }} />
      </div>
    </Stage>
  );
}
