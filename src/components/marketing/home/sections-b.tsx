import { ArrowRight, Bell, Camera, ClipboardList, FileSpreadsheet, History, IndianRupee, Layers, ListChecks, Lock, Palette, PieChart, Quote, ShieldCheck, Smartphone, UserCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { PhoneFrame } from "../phone-frame";
import { PlaceholderTag, Section, SectionHeading } from "../section";

type TT = { title: string; text: string };

export async function ForAdmins() {
  const t = await getTranslations("mkt.home.admins");
  const features = t.raw("features") as TT[];
  const icons = [UserCheck, FileSpreadsheet, Palette, PieChart, IndianRupee, History];
  return (
    <Section tone="paper" labelledBy="admins-title">
      <SectionHeading id="admins-title" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {features.map((f, i) => {
          const Icon = icons[i];
          return (
            <li key={f.title} className="flex gap-4 rounded-[var(--radius-lg)] bg-surface p-5 shadow-card">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-teal-50 text-teal-800">
                <Icon className="size-6" aria-hidden />
              </span>
              <div>
                <h3 className="text-lg font-semibold text-navy">{f.title}</h3>
                <p className="mt-1 text-body">{f.text}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

export async function SchoolsAndCoaching() {
  const t = await getTranslations("mkt.home.orgs");
  const cards = [
    { key: "school", href: "/for-schools", chip: "rounded-md" },
    { key: "coaching", href: "/for-coaching", chip: "rounded-full" },
  ] as const;
  return (
    <Section labelledBy="orgs-title">
      <SectionHeading id="orgs-title" eyebrow={t("eyebrow")} title={t("title")} />
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {cards.map((c) => (
          <article key={c.key} className="flex flex-col rounded-[1.5rem] border border-line bg-surface p-7 shadow-card">
            <h3 className="font-display text-2xl font-bold text-navy">{t(`${c.key}.title`)}</h3>
            <p className="mt-3 text-[17px] text-body">{t(`${c.key}.text`)}</p>
            <ul className="mt-5 flex flex-wrap gap-2" aria-label={t(`${c.key}.title`)}>
              {(t.raw(`${c.key}.example`) as string[]).map((e) => (
                <li key={e} className={cn("border border-teal-200 bg-teal-50 px-3 py-1.5 text-sm font-semibold text-teal-900", c.chip)}>
                  {e}
                </li>
              ))}
            </ul>
            <Link href={c.href} className="mt-auto inline-flex min-h-11 items-center gap-1 pt-6 font-semibold text-teal-800 hover:underline">
              {t(`${c.key}.link`)} <ArrowRight className="size-4" aria-hidden />
            </Link>
          </article>
        ))}
      </div>
    </Section>
  );
}

/** Small charts drawn as plain SVG on the server: no chart library on the website. */
export async function Analytics() {
  const t = await getTranslations("mkt.home.analytics");
  const tags = await getTranslations("mkt.tags");
  const days = t.raw("days") as string[];
  const topics = t.raw("topics") as string[];
  const classes = t.raw("classes") as string[];
  const completion = [82, 76, 88, 71, 90, 64];
  const weakness = [42, 35, 21, 14];
  const perf = [68, 74, 61, 79];
  return (
    <Section tone="navy" labelledBy="analytics-title">
      <SectionHeading id="analytics-title" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} onDark />
      <div className="mt-10 grid gap-5 lg:grid-cols-3">
        <ChartCard title={t("completion")} tag={tags("sample")}>
          <div className="flex h-40 items-end gap-2">
            {completion.map((v, i) => (
              <div key={days[i]} className="flex flex-1 flex-col items-center justify-end gap-1">
                <span className="text-xs font-semibold text-navy">{v}%</span>
                <div className="w-full rounded-t-md bg-teal-600" style={{ height: `${v}%` }} />
                <span className="text-xs text-body">{days[i]}</span>
              </div>
            ))}
          </div>
          <p className="sr-only">{days.map((d, i) => `${d} ${completion[i]}%`).join(", ")}</p>
        </ChartCard>
        <ChartCard title={t("weakness")} tag={tags("sample")}>
          <ul className="space-y-3">
            {topics.map((tp, i) => (
              <li key={tp}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="font-medium text-ink">{tp}</span>
                  <span className="font-semibold text-navy">{weakness[i]}%</span>
                </div>
                <div className="h-2.5 rounded-full bg-paper">
                  <div className="h-2.5 rounded-full bg-orange" style={{ width: `${weakness[i] * 2}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </ChartCard>
        <ChartCard title={t("performance")} tag={tags("sample")}>
          <ul className="space-y-3">
            {classes.map((c, i) => (
              <li key={c} className="flex items-center gap-3">
                <span className="w-10 text-sm font-semibold text-ink">{c}</span>
                <div className="h-6 flex-1 rounded-md bg-paper">
                  <div className="flex h-6 items-center justify-end rounded-md bg-navy pr-2 text-xs font-semibold text-white" style={{ width: `${perf[i]}%` }}>
                    {perf[i]}%
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </ChartCard>
      </div>
    </Section>
  );
}

function ChartCard({ title, tag, children }: { title: string; tag: string; children: React.ReactNode }) {
  return (
    <figure className="rounded-[var(--radius-lg)] bg-surface p-5 text-ink shadow-raised">
      <figcaption className="mb-4 flex items-start justify-between gap-2">
        <span className="font-semibold text-navy">{title}</span>
        <PlaceholderTag className="shrink-0">{tag}</PlaceholderTag>
      </figcaption>
      {children}
    </figure>
  );
}

export async function PhoneApp() {
  const t = await getTranslations("mkt.home.phone");
  const screens = t.raw("screens") as TT[];
  const hw = await getTranslations("mkt.home.parents.phone");
  return (
    <Section labelledBy="phone-title">
      <SectionHeading id="phone-title" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <ul className="mt-12 grid gap-10 md:grid-cols-3">
        {screens.map((s, i) => (
          <li key={s.title} className="flex flex-col items-center text-center">
            <PhoneFrame className="w-60">
              <div className="flex h-72 flex-col">
                {i === 0 && (
                  <div className="relative flex flex-1 items-center justify-center rounded-xl bg-navy-800">
                    <div className="absolute inset-6 rounded-lg border-2 border-dashed border-orange" aria-hidden />
                    <div className="h-36 w-28 rotate-2 rounded bg-[repeating-linear-gradient(#FDFBF4_0,#FDFBF4_14px,#9DB7D8_15px)]" aria-hidden />
                    <p className="absolute inset-x-3 bottom-3 rounded-md bg-black/50 px-2 py-1 text-[11px] text-white">{t("scanHint")}</p>
                    <Camera className="absolute right-3 top-3 size-5 text-white" aria-hidden />
                  </div>
                )}
                {i === 1 && (
                  <ul className="space-y-2">
                    {[
                      ["bg-orange", hw("homeworkValue")],
                      ["bg-teal-600", "4 / 5"],
                      ["bg-teal-600", "5 / 5"],
                      ["bg-navy-300", "…"],
                    ].map(([c, v], k) => (
                      <li key={k} className="flex items-center gap-2 rounded-xl bg-surface p-2.5">
                        <span className={cn("h-8 w-1.5 rounded-full", c)} aria-hidden />
                        <span className="h-2 flex-1 rounded bg-paper" aria-hidden />
                        <span className="text-xs font-semibold text-navy">{v}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {i === 2 && (
                  <ul className="space-y-2">
                    {[0, 1, 2].map((k) => (
                      <li key={k} className="flex gap-2 rounded-xl bg-surface p-2.5">
                        <Bell className="size-4 shrink-0 text-teal-700" aria-hidden />
                        <span className="flex-1 space-y-1.5" aria-hidden>
                          <span className="block h-2 w-4/5 rounded bg-navy-100" />
                          <span className="block h-2 w-3/5 rounded bg-paper" />
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </PhoneFrame>
            <h3 className="mt-5 text-lg font-semibold text-navy">{s.title}</h3>
            <p className="mt-1 max-w-xs text-body">{s.text}</p>
          </li>
        ))}
      </ul>
      <p className="mt-10 flex items-center justify-center gap-2 text-center text-sm text-muted">
        <Smartphone className="size-4" aria-hidden /> {t("note")}
      </p>
    </Section>
  );
}

export async function HowItWorks() {
  const t = await getTranslations("mkt.home.how");
  const steps = t.raw("steps") as TT[];
  return (
    <Section tone="paper" labelledBy="how-title">
      <SectionHeading id="how-title" eyebrow={t("eyebrow")} title={t("title")} />
      <ol className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s.title} className="rounded-[var(--radius-lg)] bg-surface p-6 shadow-card">
            <span className="font-display text-5xl font-bold text-orange-600" aria-hidden>
              {i + 1}
            </span>
            <h3 className="mt-2 text-lg font-semibold text-navy">{s.title}</h3>
            <p className="mt-1 text-body">{s.text}</p>
          </li>
        ))}
      </ol>
      <Link href="/product" className="mt-8 inline-flex min-h-11 items-center gap-1 font-semibold text-teal-800 hover:underline">
        {t("link")} <ArrowRight className="size-4" aria-hidden />
      </Link>
    </Section>
  );
}

export async function SecurityCards() {
  const t = await getTranslations("mkt.home.security");
  const cards = t.raw("cards") as TT[];
  const icons = [UserCheck, Layers, Lock, ClipboardList];
  return (
    <Section labelledBy="security-title">
      <SectionHeading id="security-title" eyebrow={t("eyebrow")} title={t("title")} />
      <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c, i) => {
          const Icon = icons[i];
          return (
            <li key={c.title} className="rounded-[var(--radius-lg)] border border-line bg-surface p-5 shadow-card">
              <Icon className="size-7 text-teal-700" aria-hidden />
              <h3 className="mt-3 text-lg font-semibold text-navy">{c.title}</h3>
              <p className="mt-1 text-body">{c.text}</p>
            </li>
          );
        })}
      </ul>
      <div className="mt-6 flex flex-col gap-4 rounded-[var(--radius-lg)] bg-teal-50 p-5 sm:flex-row sm:items-center">
        <ShieldCheck className="size-8 shrink-0 text-teal-800" aria-hidden />
        <p className="flex-1 text-ink">{t("consent")}</p>
        <Link href="/security" className={buttonVariants({ variant: "secondary" })}>
          {t("link")}
        </Link>
      </div>
    </Section>
  );
}

export async function Impact() {
  const t = await getTranslations("mkt.home.impact");
  const tags = await getTranslations("mkt.tags");
  const items = t.raw("items") as { value: string; label: string }[];
  return (
    <Section tone="teal" labelledBy="impact-title">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHeading id="impact-title" eyebrow={t("eyebrow")} title={t("title")} onDark onTeal />
        <PlaceholderTag>{tags("placeholder")}</PlaceholderTag>
      </div>
      <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((it) => (
          <li key={it.label} className="border-l-4 border-orange pl-4">
            <p className="font-display text-5xl font-bold text-white">{it.value}</p>
            <p className="mt-1 text-teal-50">{it.label}</p>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-sm text-teal-100">{t("note")}</p>
    </Section>
  );
}

export async function Testimonials() {
  const t = await getTranslations("mkt.home.testimonials");
  const tags = await getTranslations("mkt.tags");
  const items = t.raw("items") as { quote: string; who: string; where: string }[];
  return (
    <Section labelledBy="testimonials-title">
      <SectionHeading id="testimonials-title" eyebrow={t("eyebrow")} title={t("title")} />
      <p className="mt-4 flex flex-wrap items-center gap-2 text-[15px] text-body">
        <PlaceholderTag>{tags("placeholder")}</PlaceholderTag> {t("note")}
      </p>
      <ul className="mt-8 grid gap-5 md:grid-cols-3">
        {items.map((it) => (
          <li key={it.who}>
            <figure className="h-full rounded-[var(--radius-lg)] border border-dashed border-line-strong bg-surface p-6">
              <Quote className="size-7 text-navy-200" aria-hidden />
              <blockquote className="mt-3 text-[17px] italic text-body">{it.quote}</blockquote>
              <figcaption className="mt-4 text-sm">
                <span className="block font-semibold text-navy">{it.who}</span>
                <span className="text-muted">{it.where}</span>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export async function Faq() {
  const t = await getTranslations("mkt.home.faq");
  const items = t.raw("items") as { q: string; a: string }[];
  return (
    <Section tone="paper" labelledBy="faq-title">
      <div className="grid gap-10 lg:grid-cols-[1fr_2fr]">
        <SectionHeading id="faq-title" eyebrow={t("eyebrow")} title={t("title")} />
        <div className="divide-y divide-line rounded-[var(--radius-lg)] border border-line bg-surface">
          {items.map((it) => (
            <details key={it.q} className="group px-5">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-semibold text-navy [&::-webkit-details-marker]:hidden">
                {it.q}
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-paper text-xl transition-transform group-open:rotate-45" aria-hidden>
                  +
                </span>
              </summary>
              <p className="pb-5 text-[17px] leading-relaxed text-body">{it.a}</p>
            </details>
          ))}
        </div>
      </div>
    </Section>
  );
}

export async function ClosingCta() {
  const t = await getTranslations("mkt.home.cta");
  return (
    <section aria-labelledby="cta-title" className="px-5 py-16 sm:px-8 sm:py-20">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] bg-navy px-6 py-14 text-center sm:px-12" data-on-dark="">
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-teal-700/40 blur-2xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-16 size-72 rounded-full bg-orange/25 blur-2xl" />
        <h2 id="cta-title" className="relative mx-auto max-w-3xl text-balance font-display text-3xl font-bold text-white sm:text-5xl">
          {t("title")}
        </h2>
        <p className="relative mx-auto mt-4 max-w-2xl text-lg text-navy-100">{t("lead")}</p>
        <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/contact" className={buttonVariants({ variant: "cta", size: "lg" })}>
            {t("button")} <ArrowRight aria-hidden />
          </Link>
          <Link href="/pricing" className="inline-flex min-h-13 items-center justify-center rounded-[var(--radius-md)] border border-white/30 px-6 text-lg font-semibold text-white hover:bg-white/10">
            <ListChecks className="mr-2 size-5" aria-hidden /> {t("secondary")}
          </Link>
        </div>
      </div>
    </section>
  );
}
