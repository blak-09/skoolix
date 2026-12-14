import { ArrowRight, Bell, Camera, ClipboardList, FileSpreadsheet, History, IndianRupee, Layers, ListChecks, Lock, Palette, PieChart, ShieldCheck, Smartphone, UserCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { PhoneFrame } from "../phone-frame";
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
  const hw = await getTranslations("mkt.home.parents.phone");
  return (
    <Stage labelledBy="phone-title" className="bg-s-bg-2">
      <StageHeading id="phone-title" badge={<StageBadge label={t("eyebrow")}>{t("badgeText")}</StageBadge>} title={t("titleMain")} accent={t("titleAccent")} lead={t("lead")} />
      <ul className="mt-16 grid gap-12 md:grid-cols-3 md:gap-8">
        {screens.map((s, i) => (
          <li key={s.title} className={cn("flex flex-col items-center text-center", i === 1 && "md:-translate-y-8")}>
            <Reveal delay={i * 0.1} className="flex flex-col items-center">
              <PhoneFrame site className="w-60">
                <div className="flex h-72 flex-col">
                  {i === 0 && (
                    <div className="relative flex flex-1 items-center justify-center rounded-xl bg-navy-800">
                      <div className="absolute inset-6 rounded-lg border-2 border-dashed border-orange" aria-hidden />
                      <div className="h-36 w-28 rotate-2 rounded bg-[repeating-linear-gradient(#FDFBF4_0,#FDFBF4_14px,#9DB7D8_15px)]" aria-hidden />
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
                          <span className="text-sm font-semibold text-navy">{v}</span>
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
          <PillLink href="/contact" size="lg">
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
