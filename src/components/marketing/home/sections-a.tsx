import { BookOpen, Camera, CheckCircle2, ClipboardCheck, Eye, GraduationCap, Info, MessageCircle, School, ScanLine, Sparkles, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { HandwritingCard, type HandwritingSample } from "@/components/features/handwriting-card";
import { cn } from "@/lib/cn";
import { PhoneFrame } from "../phone-frame";
import { DrawLine } from "../draw-line";
import { Reveal } from "../reveal";
import { PlaceholderTag } from "../section";
import { Stage, StageBadge, StageHeading } from "../stage";
import { AnswerKeyTable, type AnswerKeyText } from "./answer-key";
import { ModesEngine, type EngineText } from "./modes-engine";

type TT = { title: string; text: string };

export async function TrustedBy() {
  const t = await getTranslations("mkt.home.trust");
  const tags = await getTranslations("mkt.tags");
  const items = t.raw("items") as string[];
  const icons = [School, GraduationCap, BookOpen];
  // The row is repeated so the slow scroll loops without a gap. Copies are hidden from screen readers.
  const row = (copy: number) => (
    <ul aria-hidden={copy > 0 || undefined} className="flex shrink-0 items-center gap-4 pr-4">
      {[0, 1].flatMap((rep) =>
        items.map((it, i) => {
          const Icon = icons[i % icons.length];
          return (
            <li key={`${rep}-${it}`} aria-hidden={rep > 0 || undefined} className={cn("s-glass flex shrink-0 items-center gap-3 whitespace-nowrap rounded-full px-6 py-3.5 text-lg font-semibold text-s-text")}>
              <Icon className="size-6 text-s-accent" aria-hidden /> {it}
            </li>
          );
        }),
      )}
    </ul>
  );
  return (
    <section aria-labelledby="trust-title" className="s-stage relative overflow-clip border-y border-s-border bg-s-bg-2 py-12">
      <h2 id="trust-title" className="mx-auto max-w-3xl px-5 text-center text-base font-semibold uppercase tracking-[0.12em] text-s-muted">
        {t("title")}
      </h2>
      <div className="s-marquee-mask mt-8 flex overflow-hidden">
        <div className="s-marquee flex">
          {row(0)}
          {row(1)}
        </div>
      </div>
      <p className="mx-auto mt-6 flex max-w-3xl flex-wrap items-center justify-center gap-2 px-5 text-center text-base text-s-muted">
        <PlaceholderTag>{tags("placeholder")}</PlaceholderTag> {t("note")}
      </p>
    </section>
  );
}

export async function Problem() {
  const t = await getTranslations("mkt.home.problem");
  const tags = await getTranslations("mkt.tags");
  const stats = t.raw("stats") as { value: string; label: string }[];
  const flow = t.raw("flow") as TT[];
  const icons = [BookOpen, Camera, Sparkles, Eye, MessageCircle];
  return (
    <Stage labelledBy="problem-title">
      <StageHeading id="problem-title" badge={<StageBadge label={t("eyebrow")}>{t("badgeText")}</StageBadge>} title={t("titleMain")} accent={t("titleAccent")} lead={t("lead")} />
      <ul className="mt-14 grid gap-4 sm:grid-cols-3">
        {stats.map((s, i) => (
          <li key={s.label}>
            <Reveal delay={i * 0.08} className="s-glass relative h-full p-6 sm:p-7">
              <PlaceholderTag className="absolute right-4 top-4">{tags("placeholder")}</PlaceholderTag>
              <p className="s-grad-text mt-6 font-display text-5xl font-bold tabular sm:text-6xl">{s.value}</p>
              <p className="mt-3 text-lg text-s-muted">{s.label}</p>
            </Reveal>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-center text-sm text-s-muted">{t("statsNote")}</p>

      <h3 className="mt-20 text-center font-display text-2xl font-bold sm:text-3xl">{t("flowTitle")}</h3>
      <div className="relative mt-10">
        {/* the line joining the five steps: down the left on phones, across on wider screens */}
        <DrawLine className="bottom-10 left-7 top-10 w-0.5 md:inset-x-[10%] md:bottom-auto md:top-7 md:h-0.5 md:w-auto" />
        <ol className="relative grid gap-8 md:grid-cols-5 md:gap-4">
          {flow.map((f, i) => {
            const Icon = icons[i];
            return (
              <li key={f.title}>
                <Reveal delay={i * 0.1} className="flex gap-5 md:flex-col md:items-center md:gap-4 md:text-center">
                  <span className={cn("relative grid size-14 shrink-0 place-items-center rounded-full border bg-s-bg-2", i === 3 ? "border-[#F28C28] text-[#FFB347] shadow-[0_0_28px_-4px_rgb(242_140_40/0.7)]" : "border-s-accent/60 text-s-accent shadow-[0_0_28px_-6px_rgb(43_184_196/0.6)]")}>
                    <Icon className="size-6" aria-hidden />
                  </span>
                  <div>
                    <p className="text-lg font-semibold text-s-text">{f.title}</p>
                    <p className="mt-1 text-base leading-snug text-s-muted">{f.text}</p>
                  </div>
                </Reveal>
              </li>
            );
          })}
        </ol>
      </div>
    </Stage>
  );
}

export async function TwoModes() {
  const t = await getTranslations("mkt.home.modes");
  const mode = (k: "homework" | "tests") => ({ label: t(`${k}.label`), title: t(`${k}.title`), points: t.raw(`${k}.points`) as string[], badge: t(`${k}.badge`) });
  const engine = { ...(t.raw("engine") as Omit<EngineText, "modes">), modes: { homework: mode("homework"), tests: mode("tests") } };
  return (
    <Stage id="engine" labelledBy="modes-title" className="bg-s-bg-2">
      <StageHeading id="modes-title" badge={<StageBadge label={t("eyebrow")}>{t("badgeText")}</StageBadge>} title={t("titleMain")} accent={t("titleAccent")} lead={t("lead")} />
      <ModesEngine text={engine} />
    </Stage>
  );
}

export async function AnswerKey() {
  const t = await getTranslations("mkt.home.answerKey");
  const tags = await getTranslations("mkt.tags");
  const keys = ["tableLabel", "colQ", "colWrote", "colKey", "colMark", "right", "wrong", "note", "total"] as const;
  const text = { ...(Object.fromEntries(keys.map((k) => [k, t(k)])) as Omit<AnswerKeyText, "sampleTag">), sampleTag: tags("sample") };
  const points = t.raw("points") as string[];
  return (
    <Stage id="answer-key" labelledBy="key-title" className="bg-s-bg-2">
      <StageHeading id="key-title" badge={<StageBadge label={t("eyebrow")}>{t("badgeText")}</StageBadge>} title={t("titleMain")} accent={t("titleAccent")} lead={t("lead")} />
      <div className="mt-14 grid items-center gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-12">
        <AnswerKeyTable text={text} />
        <ul className="space-y-3">
          {points.map((p, i) => (
            <li key={p}>
              <Reveal delay={i * 0.08} className="s-glass flex gap-3 p-4 text-lg text-s-text">
                <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-s-accent" aria-hidden />
                {p}
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </Stage>
  );
}

export async function Handwriting() {
  const t = await getTranslations("mkt.home.hand");
  const samples: HandwritingSample[] = ["neat", "cursive", "rough", "equations", "hindi"];
  return (
    <Stage labelledBy="hand-title">
      <StageHeading id="hand-title" badge={<StageBadge label={t("eyebrow")}>{t("badgeText")}</StageBadge>} title={t("titleMain")} accent={t("titleAccent")} lead={t("lead")} />
      <ul className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {samples.map((s, i) => (
          <li key={s}>
            <Reveal delay={(i % 3) * 0.08} className="h-full transition-transform duration-300 hover:-translate-y-1 motion-reduce:hover:translate-y-0">
              <HandwritingCard sample={s} site lowNote={t("toTeacher")} className={cn("h-full", i % 2 ? "rotate-[0.6deg]" : "-rotate-[0.6deg]")} />
            </Reveal>
          </li>
        ))}
        <li className="flex items-center gap-3 rounded-[14px] border border-dashed border-s-border-strong p-6 text-lg text-s-muted">
          <Info className="size-6 shrink-0 text-s-accent" aria-hidden />
          <p>{t("note")}</p>
        </li>
      </ul>
    </Stage>
  );
}

export async function ForParents() {
  const t = await getTranslations("mkt.home.parents");
  const p = await getTranslations("mkt.home.parents.phone");
  const points = t.raw("points") as string[];
  return (
    <Stage labelledBy="parents-title">
      <StageHeading id="parents-title" badge={<StageBadge label={t("eyebrow")}>{t("badgeText")}</StageBadge>} title={t("titleMain")} accent={t("titleAccent")} lead={t("lead")} />
      <div className="mt-14 grid items-center gap-12 lg:grid-cols-[1fr_auto_1fr]">
        <ul className="space-y-3">
          {points.map((pt, i) => (
            <li key={pt}>
              <Reveal delay={i * 0.08} className="s-glass flex gap-3 p-4 text-lg text-s-text">
                <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-s-accent" aria-hidden />
                {pt}
              </Reveal>
            </li>
          ))}
        </ul>
        <div className="relative mx-auto">
          <div className="absolute -inset-10 -z-10 rounded-full bg-[radial-gradient(closest-side,rgb(43_184_196/0.25),transparent)]" aria-hidden />
          <PhoneFrame site className="w-72">
            <div className="rounded-2xl bg-gradient-to-br from-navy to-teal-700 p-3 text-white">
              <p className="font-display text-lg font-bold">{p("child")}</p>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {[
                [p("attendance"), p("attendanceValue")],
                [p("homework"), p("homeworkValue")],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl border border-line bg-surface p-2.5">
                  <p className="text-sm font-medium text-muted">{k}</p>
                  <p className="font-display text-xl font-bold text-navy">{v}</p>
                </div>
              ))}
            </div>
            <div className="mt-2 rounded-xl border-2 border-orange bg-surface p-2.5">
              <p className="text-sm font-medium text-muted">{p("marks")}</p>
              <p className="font-display text-xl font-bold text-navy">{p("marksValue")}</p>
              <p className="text-sm font-semibold text-teal-800">{p("copy")} →</p>
            </div>
            <p className="mt-2 rounded-xl bg-surface p-2.5 text-sm leading-snug text-ink">
              <span className="mr-1 inline-block size-2 rounded-full bg-teal-600" aria-hidden />
              {p("remark")}
            </p>
          </PhoneFrame>
        </div>
        <Reveal delay={0.15}>
          <figure className="s-glass p-5">
            <figcaption className="text-sm font-semibold uppercase tracking-wider text-s-accent">{t("alertTitle")}</figcaption>
            <blockquote className="mt-3 flex gap-3 rounded-2xl rounded-tl-sm border border-s-accent/30 bg-s-accent/10 p-4 text-lg leading-relaxed text-s-text">
              <MessageCircle className="mt-1 size-5 shrink-0 text-s-accent" aria-hidden />
              <p>{t("alertText")}</p>
            </blockquote>
            <p className="mt-3 text-base text-s-muted">{t("alertNote")}</p>
          </figure>
        </Reveal>
      </div>
    </Stage>
  );
}

export async function ForTeachers() {
  const t = await getTranslations("mkt.home.teachers");
  const features = t.raw("features") as TT[];
  const icons = [Eye, Users, ScanLine, ClipboardCheck];
  return (
    <Stage labelledBy="teachers-title" className="bg-s-bg-2">
      <StageHeading id="teachers-title" badge={<StageBadge label={t("eyebrow")}>{t("badgeText")}</StageBadge>} title={t("titleMain")} accent={t("titleAccent")} lead={t("lead")} />
      <div className="mt-14 grid items-center gap-8 lg:grid-cols-[1.2fr_1fr]">
        <ul className="grid gap-4 sm:grid-cols-2">
          {features.map((f, i) => {
            const Icon = icons[i];
            return (
              <li key={f.title}>
                <Reveal delay={i * 0.08} className="s-glass h-full p-5 transition-colors hover:border-s-accent/50">
                  <span className="grid size-12 place-items-center rounded-full border border-s-accent/40 bg-s-bg text-s-accent shadow-[var(--s-glow-teal)]">
                    <Icon className="size-6" aria-hidden />
                  </span>
                  <h3 className="mt-4 text-lg font-semibold text-s-text">{f.title}</h3>
                  <p className="mt-1 text-s-muted">{f.text}</p>
                </Reveal>
              </li>
            );
          })}
        </ul>
        <div className="s-glass s-grad-border p-6" role="img" aria-label={`${t("reviewTitle")}: ${t("reviewQ")}, 1 / 2. ${t("reviewReason")}`}>
          <p className="text-sm font-semibold uppercase tracking-wider text-s-muted">{t("reviewTitle")}</p>
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-s-border bg-s-bg/60 p-4">
            <span className="font-semibold text-s-text">{t("reviewQ")}</span>
            <span className="ml-auto grid size-11 place-items-center rounded-xl border border-s-border-strong text-2xl text-s-text" aria-hidden>
              −
            </span>
            <span className="font-display text-2xl font-bold text-s-text">
              1<span className="text-base font-medium text-s-muted"> / 2</span>
            </span>
            <span className="grid size-11 place-items-center rounded-xl border border-s-border-strong text-2xl text-s-text" aria-hidden>
              +
            </span>
          </div>
          <p className="mt-3 text-base text-s-muted">{t("reviewReason")}</p>
          <p className="mt-5 rounded-full bg-[linear-gradient(90deg,#2BB8C4,#F28C28)] px-4 py-3 text-center font-semibold text-[#070D1B]">{t("reviewApprove")}</p>
        </div>
      </div>
    </Stage>
  );
}
