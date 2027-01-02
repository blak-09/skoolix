import { ArrowRight, ClipboardList, FileSpreadsheet, History, IndianRupee, Layers, ListChecks, Lock, Palette, PieChart, ShieldCheck, Smartphone, UserCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { Reveal } from "../reveal";
import { DrawLine } from "../draw-line";
import { PillLink, Stage, StageBadge, StageHeading } from "../stage";

type TT = { title: string; text: string };

export async function ForAdmins() {
  const t = await getTranslations("mkt.home.admins");
  const features = t.raw("features") as TT[];
  const icons = [UserCheck, FileSpreadsheet, Palette, PieChart, IndianRupee, History];
  return (
    <Stage labelledBy="admins-title">
      <StageHeading id="admins-title" badge={<StageBadge label={t("eyebrow")}>{t("badgeText")}</StageBadge>} title={t("titleMain")} accent={t("titleAccent")} lead={t("lead")} />
      <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {features.map((f, i) => {
          const Icon = icons[i];
          return (
            <li key={f.title}>
              <Reveal delay={(i % 3) * 0.08} className="s-glass flex h-full gap-4 p-5 transition-colors hover:border-s-accent/50">
                <span className={cn("grid size-12 shrink-0 place-items-center rounded-full border bg-s-bg", i === 4 ? "border-[#F28C28]/50 text-s-accent-2 shadow-[var(--s-glow-orange)]" : "border-s-accent/40 text-s-accent shadow-[var(--s-glow-teal)]")}>
                  <Icon className="size-6" aria-hidden />
                </span>
                <div>
                  <h3 className="text-lg font-semibold text-s-text">{f.title}</h3>
                  <p className="mt-1 text-s-muted">{f.text}</p>
                </div>
              </Reveal>
            </li>
          );
        })}
      </ul>
      <SchoolPreview/>
    </Stage>
  );
}

export async function SchoolsAndCoaching() {
  const t = await getTranslations("mkt.home.orgs");
  const cards = [
    { key: "school", href: "/for-schools", chip: "rounded-md" },
    { key: "coaching", href: "/for-coaching", chip: "rounded-full" },
  ] as const;
  return (
    <Stage labelledBy="orgs-title" className="bg-s-bg-2">
      <StageHeading id="orgs-title" badge={<StageBadge label={t("eyebrow")}>{t("badgeText")}</StageBadge>} title={t("titleMain")} accent={t("titleAccent")} />
      <div className="mt-14 grid gap-6 md:grid-cols-2">
        {cards.map((c, i) => (
          <Reveal key={c.key} delay={i * 0.1} className="h-full">
            <article className="s-glass s-grad-border flex h-full flex-col p-7">
              <h3 className="font-display text-2xl font-bold text-s-text">{t(`${c.key}.title`)}</h3>
              <p className="mt-3 text-lg text-s-muted">{t(`${c.key}.text`)}</p>
              <ul className="mt-5 flex flex-wrap gap-2" aria-label={t(`${c.key}.title`)}>
                {(t.raw(`${c.key}.example`) as string[]).map((e) => (
                  <li key={e} className={cn("border border-s-accent/40 bg-s-accent/10 px-3 py-1.5 text-sm font-semibold text-s-text", c.chip)}>
                    {e}
                  </li>
                ))}
              </ul>
              <Link href={c.href} className="mt-auto inline-flex min-h-11 items-center gap-1 pt-6 font-semibold text-s-accent hover:underline">
                {t(`${c.key}.link`)} <ArrowRight className="size-4" aria-hidden />
              </Link>
            </article>
          </Reveal>
        ))}
      </div>
    </Stage>
  );
}

export async function PhoneApp() {
  const t = await getTranslations("mkt.home.phone");
  const screens = t.raw("screens") as TT[];
  return (
    <Stage labelledBy="phone-title" className="bg-s-bg-2">
      <StageHeading id="phone-title" badge={<StageBadge label={t("eyebrow")}>{t("badgeText")}</StageBadge>} title={t("titleMain")} accent={t("titleAccent")} lead={t("lead")} />
      <ul className="mt-16 grid gap-12 md:grid-cols-3 md:gap-8">
        {screens.map((s, i) => (
          <li key={s.title} className={cn("flex flex-col items-center text-center", i === 1 && "md:-translate-y-8")}>
            <Reveal delay={i * 0.1} className="flex flex-col items-center">
              <div className="s-glass grid h-36 w-60 place-items-center p-6 text-center font-semibold text-s-accent">{["School updates", "Homework", "Teacher feedback"][i]}</div>
              <h3 className="mt-6 text-lg font-semibold text-s-text">{s.title}</h3>
              <p className="mt-1 max-w-xs text-s-muted">{s.text}</p>
            </Reveal>
          </li>
        ))}
      </ul>
      <p className="mt-12 flex items-center justify-center gap-2 text-center text-base text-s-muted">
        <Smartphone className="size-5" aria-hidden /> {t("note")}
      </p>
    </Stage>
  );
}

export async function HowItWorks() {
  const t = await getTranslations("mkt.home.how");
  const steps = t.raw("steps") as TT[];
  return (
    <Stage labelledBy="how-title">
      <StageHeading id="how-title" badge={<StageBadge label={t("eyebrow")}>{t("badgeText")}</StageBadge>} title={t("titleMain")} accent={t("titleAccent")} />
      <div className="relative mt-14">
        <DrawLine className="absolute left-7 top-2 h-[calc(100%-1rem)] w-0.5 md:left-[12.5%] md:right-[12.5%] md:top-7 md:h-0.5 md:w-auto" />
        <ol className="relative grid gap-8 md:grid-cols-4 md:gap-5">
          {steps.map((s, i) => (
            <li key={s.title} className="flex gap-5 md:flex-col md:items-center md:text-center">
              <span className="grid size-14 shrink-0 place-items-center rounded-full border border-s-accent/50 bg-s-bg font-display text-2xl font-bold text-s-text shadow-[var(--s-glow-teal)]">{i + 1}</span>
              <Reveal delay={i * 0.08}>
                <h3 className="text-lg font-semibold text-s-text">{s.title}</h3>
                <p className="mt-1 text-s-muted">{s.text}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
      <div className="mt-12 text-center">
        <PillLink href="/product" variant="secondary">
          {t("link")}
        </PillLink>
      </div>
    </Stage>
  );
}

export async function SecurityCards() {
  const t = await getTranslations("mkt.home.security");
  const cards = t.raw("cards") as TT[];
  const icons = [UserCheck, Layers, Lock, ClipboardList];
  return (
    <Stage labelledBy="security-title" className="bg-s-bg-2">
      <StageHeading id="security-title" badge={<StageBadge label={t("eyebrow")}>{t("badgeText")}</StageBadge>} title={t("titleMain")} accent={t("titleAccent")} />
      <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c, i) => {
          const Icon = icons[i];
          return (
            <li key={c.title}>
              <Reveal delay={i * 0.08} className="s-glass h-full p-5 transition-colors hover:border-s-accent/50">
                <span className="grid size-12 place-items-center rounded-full border border-s-accent/40 bg-s-bg text-s-accent shadow-[var(--s-glow-teal)]">
                  <Icon className="size-6" aria-hidden />
                </span>
                <h3 className="mt-4 text-lg font-semibold text-s-text">{c.title}</h3>
                <p className="mt-1 text-s-muted">{c.text}</p>
              </Reveal>
            </li>
          );
        })}
      </ul>
      <div className="s-glass s-grad-border mt-6 flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <ShieldCheck className="size-9 shrink-0 text-s-accent" aria-hidden />
        <p className="flex-1 text-lg text-s-text">{t("consent")}</p>
        <PillLink href="/security" variant="secondary" size="sm">
          {t("link")}
        </PillLink>
      </div>
    </Stage>
  );
}

export async function Faq({ ns = "mkt.home.faq", tone = "paper" }: { ns?: string; tone?: "paper" | "plain" } = {}) {
  const t = await getTranslations(ns);
  const items = t.raw("items") as { q: string; a: string }[];
  const split = t.has("titleMain");
  return (
    <Stage labelledBy="faq-title" className={tone === "paper" ? "bg-s-bg-2" : undefined} decor={false}>
      <div className="grid gap-10 lg:grid-cols-[1fr_2fr]">
        <StageHeading
          id="faq-title"
          align="left"
          badge={split ? <StageBadge label={t("eyebrow")}>{t("badgeText")}</StageBadge> : <StageBadge label={t("eyebrow")} />}
          title={split ? t("titleMain") : t("title")}
          accent={split ? t("titleAccent") : undefined}
        />
        <div className="space-y-3">
          {items.map((it) => (
            <details key={it.q} className="s-glass group px-5 transition-colors open:border-s-accent/50">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-semibold text-s-text [&::-webkit-details-marker]:hidden">
                {it.q}
                <span className="grid size-9 shrink-0 place-items-center rounded-full border border-s-border-strong text-xl text-s-accent transition-transform group-open:rotate-45" aria-hidden>
                  +
                </span>
              </summary>
              <p className="pb-5 text-lg leading-relaxed text-s-muted">{it.a}</p>
            </details>
          ))}
        </div>
      </div>
    </Stage>
  );
}

export async function ClosingCta() {
  const t = await getTranslations("mkt.home.cta");
  return (
    <Stage labelledBy="cta-title" decor={false} className="py-16 sm:py-20">
      <div className="s-grad-border relative overflow-hidden rounded-[2rem] px-6 py-16 text-center sm:px-12 sm:py-20">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-28 size-80 rounded-full bg-[#2BB8C4]/25 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-28 -left-20 size-80 rounded-full bg-[#F28C28]/20 blur-3xl" />
        <StageHeading id="cta-title" title={t("titleMain")} accent={t("titleAccent")} lead={t("lead")} className="relative" />
        <div className="relative mt-10 flex flex-col justify-center gap-3 sm:flex-row">
          <PillLink href="/request-demo" size="lg">
            {t("button")}
          </PillLink>
          <PillLink href="/pricing" variant="secondary" size="lg" icon={<ListChecks className="size-5" aria-hidden />}>
            {t("secondary")}
          </PillLink>
        </div>
      </div>
    </Stage>
  );
}

function SchoolPreview(){
  const sections=[{name:"6 A",assigned:30,submitted:27,reviewed:22},{name:"6 B",assigned:32,submitted:24,reviewed:20}];
  return <figure className="mx-auto mt-9 max-w-4xl rounded-2xl border border-s-border bg-s-bg-3 p-5 text-s-text sm:p-8">
    <figcaption className="flex flex-wrap items-center justify-between gap-3 font-bold">Daily homework · Mathematics <span className="text-sm font-semibold text-s-accent">School dashboard · Demo data</span></figcaption>
    {sections.map(r=><div key={r.name} className="mt-5 border-t border-s-border pt-4">
      <div className="flex flex-wrap justify-between gap-2 text-sm">
        <b>Class {r.name}</b><p>{r.submitted} / {r.assigned} submitted · {r.submitted-r.reviewed} to review · {r.assigned-r.submitted} missing</p>
      </div>
      <progress className="mt-2 block h-3 w-full accent-indigo-600" aria-label={"Class "+r.name+" submitted"} value={r.submitted} max={r.assigned}/>
    </div>)}
    <div className="mt-6 rounded-xl bg-s-bg-2 p-4 text-sm">
      <strong>Student progress · Fractions</strong>
      <p className="mt-2">Homework 3 / 5 → Weekly test 8 / 10</p>
      <p className="mt-1 text-s-muted">Next step · Practise finding a common denominator before adding fractions.</p>
    </div>
  </figure>;
}
