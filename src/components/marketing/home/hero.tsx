import { AssessmentDemo } from "./assessment-demo";
import { PlayCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PillLink, Stage } from "../stage";
import { HeroShowcase, type ShowcaseText } from "./hero-showcase";

export async function Hero() {
  const t = await getTranslations("mkt.home.hero");
  const ts = await getTranslations("mkt.home");
  return (
    <Stage labelledBy="hero-title" width="max-w-6xl" className="pb-16 sm:pb-24">
      <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.02fr]">
        <div className="min-w-0 text-left">
          <p className="mb-5 text-sm font-bold uppercase tracking-widest text-s-accent">Less Checking. More Teaching. Better Learning.</p>
          <h1 id="hero-title" className="text-balance font-display text-[clamp(2.25rem,4.2vw,3.65rem)] font-bold leading-[1.08] tracking-tight text-s-text">
            {t("titleMain")} <span className="text-s-accent">{t("titleAccent")}</span>
          </h1>
          <p className="mt-4 text-base leading-relaxed sm:text-lg text-s-muted">{t("lead")}</p>
          <div className="mt-6 flex flex-wrap gap-2">
            <PillLink className="max-sm:px-3 max-sm:text-sm" href="/request-demo">{t("ctaDemo")}</PillLink>
            <PillLink className="max-sm:px-3 max-sm:text-sm" href="#try-checking" variant="secondary" icon={<PlayCircle aria-hidden className="size-5"/>}>Try AI Checking</PillLink>
          </div>
          <p className="mt-5 text-sm leading-relaxed text-s-muted">{t("note")}</p>
          <a className="mt-3 inline-block text-sm font-semibold text-s-accent underline underline-offset-4" href="#copy-check">{t("ctaSee")}</a>
        </div>
        <AssessmentDemo/>
      </div>
      <div id="copy-check" className="mt-10 motion-reduce:scroll-mt-24 sm:mt-14">
        <HeroShowcase text={ts.raw("showcase") as ShowcaseText} />
      </div>
    </Stage>
  );
}
