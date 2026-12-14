import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Section, SectionHeading } from "./section";

type TT = { title: string; text: string };

/** Top of an inner marketing page. */
export function PageHero({ eyebrow, title, lead, children }: { eyebrow: string; title: string; lead: string; children?: ReactNode }) {
  return (
    <section aria-labelledby="page-title" className="relative overflow-hidden border-b border-line">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(50rem_24rem_at_90%_-20%,var(--color-teal-100),transparent_70%)]" />
      <div className="relative mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
        <SectionHeading as="h1" id="page-title" eyebrow={eyebrow} title={title} lead={lead} />
        {children}
      </div>
    </section>
  );
}

/** Numbered steps in a vertical line. */
export function StepList({ steps }: { steps: TT[] }) {
  return (
    <ol className="relative mt-8 space-y-6 border-l-2 border-teal-200 pl-8">
      {steps.map((s, i) => (
        <li key={s.title} className="relative">
          <span className="absolute -left-[3.05rem] grid size-9 place-items-center rounded-full bg-teal-700 font-display font-bold text-white" aria-hidden>
            {i + 1}
          </span>
          <h3 className="text-lg font-semibold text-navy">{s.title}</h3>
          <p className="mt-1 max-w-2xl text-[17px] text-body">{s.text}</p>
        </li>
      ))}
    </ol>
  );
}

/** A grid of title + text cards. */
export function CardGrid({ items, cols = 3 }: { items: TT[]; cols?: 2 | 3 }) {
  return (
    <ul className={`mt-8 grid gap-4 sm:grid-cols-2 ${cols === 3 ? "lg:grid-cols-3" : ""}`}>
      {items.map((f) => (
        <li key={f.title} className="rounded-[var(--radius-lg)] border border-line bg-surface p-6 shadow-card">
          <h3 className="text-lg font-semibold text-navy">{f.title}</h3>
          <p className="mt-1 text-body">{f.text}</p>
        </li>
      ))}
    </ul>
  );
}

export function H2({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2 id={id} className="font-display text-2xl font-bold text-navy sm:text-3xl">
      {children}
    </h2>
  );
}

/** The demo call to action at the bottom of inner pages. */
export async function PageCta() {
  const t = await getTranslations("mkt.home.cta");
  return (
    <Section tone="navy">
      <div className="flex flex-col items-start gap-6 md:flex-row md:items-center">
        <div className="flex-1">
          <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">{t("title")}</h2>
          <p className="mt-2 text-navy-100">{t("lead")}</p>
        </div>
        <Link href="/contact" className={buttonVariants({ variant: "cta", size: "lg" })}>
          {t("button")} <ArrowRight aria-hidden />
        </Link>
      </div>
    </Section>
  );
}
