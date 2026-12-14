import { ArrowRight, CheckCircle2, Eye, PlayCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { SheetImage } from "@/components/features/sheet-image";
import { buttonVariants } from "@/components/ui/button";
import { DEMO_CROP, DEMO_MAX, DEMO_SHEET, DEMO_TOTAL } from "../demo-sheet";
import { PhoneFrame } from "../phone-frame";

export async function Hero() {
  const t = await getTranslations("mkt.home.hero");
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_30rem_at_85%_-10%,var(--color-teal-100),transparent_70%),radial-gradient(40rem_24rem_at_-10%_110%,var(--color-orange-100),transparent_70%)]" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-10 sm:px-8 sm:pt-14 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:pb-24 lg:pt-20">
        <div>
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-teal-200 bg-surface/80 px-3 py-1 text-sm font-semibold text-teal-800">
            <span className="size-2 rounded-full bg-orange" aria-hidden />
            {t("eyebrow")}
          </p>
          <h1 id="hero-title" className="text-balance font-display text-[2.6rem] font-bold leading-[1.05] tracking-tight text-navy sm:text-6xl lg:text-[4.1rem]">
            {t("title")}
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-body sm:text-xl">{t("lead")}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/contact" className={buttonVariants({ variant: "cta", size: "lg" })}>
              {t("ctaDemo")} <ArrowRight aria-hidden />
            </Link>
            <Link href="#live-demo" className={buttonVariants({ variant: "secondary", size: "lg" })}>
              <PlayCircle aria-hidden /> {t("ctaSee")}
            </Link>
          </div>
          <p className="mt-6 flex items-center gap-2 text-[15px] text-body">
            <CheckCircle2 className="size-5 shrink-0 text-teal-700" aria-hidden />
            {t("note")}
          </p>
        </div>

        {/* Layered visual: notebook page, parent phone, teacher's queue */}
        <div className="relative mx-auto w-full max-w-[34rem] pb-10 pl-6 sm:pl-14">
          <div className="rotate-2 overflow-hidden rounded-[var(--radius-lg)] shadow-raised ring-1 ring-black/5">
            <SheetImage page={DEMO_SHEET} crop={DEMO_CROP} title={t("sheetAlt")} />
          </div>

          <PhoneFrame className="absolute -bottom-2 left-0 w-[44%] min-w-40 -rotate-3">
            <p className="text-[11px] font-semibold text-muted">{t("phoneTitle")}</p>
            <div className="mt-2 rounded-xl bg-teal-50 p-2.5">
              <p className="flex items-center gap-1.5 text-[13px] font-bold leading-tight text-teal-900">
                <CheckCircle2 className="size-4 shrink-0" aria-hidden /> {t("phoneResult")}
              </p>
              <p className="mt-1 text-[11px] text-teal-800">{t("phoneSub")}</p>
            </div>
            <p className="mt-2 text-[11px] leading-snug text-ink">{t("phoneFeedback")}</p>
            <p className="sr-only">
              {DEMO_TOTAL} / {DEMO_MAX}
            </p>
          </PhoneFrame>

          <div className="absolute -right-2 -top-6 w-[58%] min-w-48 rounded-[var(--radius-lg)] border border-line bg-surface p-3 shadow-raised sm:-right-6">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-orange-700">
              <Eye className="size-4" aria-hidden /> {t("queueTitle")}
            </p>
            <ul className="mt-2 space-y-1.5 text-[12px] leading-snug text-ink">
              {[t("queueItem1"), t("queueItem2"), t("queueItem3")].map((q) => (
                <li key={q} className="flex gap-2 rounded-lg bg-paper px-2 py-1.5">
                  <span className="mt-1 size-1.5 shrink-0 rounded-full bg-orange" aria-hidden />
                  {q}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
