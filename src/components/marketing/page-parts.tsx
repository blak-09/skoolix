import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { SectionHeading } from "./section";
import { PillLink } from "./stage";

type TT = { title: string; text: string };

/** Top of an inner marketing page: the website stage with grid and soft light. */
export function PageHero({ eyebrow, title, lead, children }: { eyebrow: string; title: string; lead: string; children?: ReactNode }) {
  return (
    <section aria-labelledby="page-title" className="s-stage relative isolate overflow-clip bg-s-bg pb-16 sm:pb-20">
      <div aria-hidden className="s-aurora pointer-events-none absolute inset-0 -z-10" />
      <div aria-hidden className="s-grid pointer-events-none absolute inset-0 -z-10" />
      <div className="relative mx-auto max-w-6xl px-5 sm:px-8">
        <SectionHeading as="h1" id="page-title" eyebrow={eyebrow} title={title} lead={lead} />
        {children}
      </div>
    </section>
  );
}

/** Numbered steps in a vertical line. */
export function StepList({ steps }: { steps: TT[] }) {
  return (
    <ul className="relative mt-8 space-y-6 border-l-2 border-s-accent/40 pl-8">
      {steps.map((s, i) => (
        <li key={s.title} className="relative">
          <span className="absolute -left-[3.05rem] grid size-9 place-items-center rounded-full border border-s-accent/50 bg-s-bg font-display font-bold text-s-text shadow-[var(--s-glow-teal)]">{i + 1}</span>
          <h3 className="text-lg font-semibold text-s-text">{s.title}</h3>
          <p className="mt-1 max-w-2xl text-lg text-s-muted">{s.text}</p>
        </li>
      ))}
    </ul>
  );
}

/** A grid of title + text cards. */
export function CardGrid({ items, cols = 3 }: { items: TT[]; cols?: 2 | 3 }) {
  return (
    <ul className={`mt-8 grid gap-4 sm:grid-cols-2 ${cols === 3 ? "lg:grid-cols-3" : ""}`}>
      {items.map((f) => (
        <li key={f.title} className="s-glass p-6 transition-colors hover:border-s-accent/50">
          <h3 className="text-lg font-semibold text-s-text">{f.title}</h3>
          <p className="mt-1 text-s-muted">{f.text}</p>
        </li>
      ))}
    </ul>
  );
}

export function H2({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2 id={id} className="font-display text-2xl font-bold text-s-text sm:text-3xl">
      {children}
    </h2>
  );
}

/** The demo call to action at the bottom of inner pages. */
export async function PageCta() {
  const t = await getTranslations("mkt.home.cta");
  return (
    <section aria-labelledby="page-cta-title" className="s-stage bg-s-bg px-5 py-16 sm:px-8 sm:py-20">
      <div className="s-grad-border relative mx-auto flex max-w-6xl flex-col items-start gap-6 overflow-hidden rounded-[2rem] p-8 sm:p-10 md:flex-row md:items-center">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-28 size-72 rounded-full bg-[#2BB8C4]/20 blur-3xl" />
        <div className="relative flex-1">
          <h2 id="page-cta-title" className="font-display text-2xl font-bold text-s-text sm:text-3xl">
            {t("titleMain")} <span className="s-grad-text">{t("titleAccent")}</span>
          </h2>
          <p className="mt-2 text-lg text-s-muted">{t("lead")}</p>
        </div>
        <PillLink href="/request-demo" size="lg" className="relative">
          {t("button")}
        </PillLink>
      </div>
    </section>
  );
}
