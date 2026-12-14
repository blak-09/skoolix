import { ArrowRight, BookOpen, Camera, CheckCircle2, ClipboardCheck, Eye, GraduationCap, Info, MessageCircle, School, ScanLine, Sparkles, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { HandwritingCard, type HandwritingSample } from "@/components/features/handwriting-card";
import { cn } from "@/lib/cn";
import { PhoneFrame } from "../phone-frame";
import { CheckList, PlaceholderTag, Section, SectionHeading } from "../section";

type TT = { title: string; text: string };

export async function TrustedBy() {
  const t = await getTranslations("mkt.home.trust");
  const tags = await getTranslations("mkt.tags");
  const items = t.raw("items") as string[];
  const icons = [School, GraduationCap, BookOpen];
  return (
    <section aria-labelledby="trust-title" className="border-y border-line bg-surface py-10">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <h2 id="trust-title" className="text-center text-base font-semibold text-body">
          {t("title")}
        </h2>
        <ul className="mt-6 grid gap-3 sm:grid-cols-3">
          {items.map((it, i) => {
            const Icon = icons[i];
            return (
              <li key={it} className="flex items-center justify-center gap-3 rounded-[var(--radius-lg)] border border-dashed border-line-strong px-4 py-5 text-lg font-semibold text-navy">
                <Icon className="size-6 text-teal-700" aria-hidden /> {it}
              </li>
            );
          })}
        </ul>
        <p className="mt-4 flex flex-wrap items-center justify-center gap-2 text-center text-sm text-body">
          <PlaceholderTag>{tags("placeholder")}</PlaceholderTag> {t("note")}
        </p>
      </div>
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
    <Section labelledBy="problem-title">
      <SectionHeading id="problem-title" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <ul className="mt-10 grid gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <li key={s.label} className="relative rounded-[var(--radius-lg)] border border-line bg-surface p-6 shadow-card">
            <PlaceholderTag className="absolute right-4 top-4">{tags("placeholder")}</PlaceholderTag>
            <p className="font-display text-5xl font-bold text-navy">{s.value}</p>
            <p className="mt-2 text-body">{s.label}</p>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted">{t("statsNote")}</p>

      <h3 className="mt-14 font-display text-2xl font-bold text-navy">{t("flowTitle")}</h3>
      <ol className="mt-6 grid gap-4 md:grid-cols-5">
        {flow.map((f, i) => {
          const Icon = icons[i];
          return (
            <li key={f.title} className="relative flex gap-4 rounded-[var(--radius-lg)] bg-paper p-5 md:flex-col md:gap-3">
              <span className={cn("grid size-12 shrink-0 place-items-center rounded-2xl", i === 3 ? "bg-orange text-navy" : "bg-teal-700 text-white")}>
                <Icon className="size-6" aria-hidden />
              </span>
              <div>
                <p className="font-semibold text-navy">
                  <span className="sr-only">{i + 1}. </span>
                  {f.title}
                </p>
                <p className="mt-1 text-[15px] leading-snug text-body">{f.text}</p>
              </div>
              {i < flow.length - 1 && <ArrowRight className="absolute -right-4 top-9 z-10 hidden size-5 text-teal-700 md:block" aria-hidden />}
            </li>
          );
        })}
      </ol>
    </Section>
  );
}

export async function TwoModes() {
  const t = await getTranslations("mkt.home.modes");
  const modes = [
    { key: "homework", icon: Sparkles, tone: "teal" },
    { key: "tests", icon: ClipboardCheck, tone: "navy" },
  ] as const;
  return (
    <Section tone="paper" labelledBy="modes-title">
      <SectionHeading id="modes-title" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        {modes.map(({ key, icon: Icon, tone }) => (
          <article key={key} className={cn("flex flex-col rounded-[1.5rem] p-7 sm:p-9", tone === "teal" ? "bg-teal-800 text-teal-50" : "bg-navy text-navy-100")} data-on-dark="">
            <p className={cn("flex items-center gap-2 text-sm font-semibold uppercase tracking-wider", tone === "teal" ? "text-teal-100" : "text-orange")}>
              <Icon className="size-5" aria-hidden /> {t(`${key}.label`)}
            </p>
            <h3 className="mt-3 font-display text-2xl font-bold text-white sm:text-3xl">{t(`${key}.title`)}</h3>
            <CheckList items={t.raw(`${key}.points`) as string[]} onDark className="mt-6 text-[17px]" />
            <p className="mt-8 inline-flex w-fit items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold text-white">
              <CheckCircle2 className="size-4 text-orange" aria-hidden /> {t(`${key}.badge`)}
            </p>
          </article>
        ))}
      </div>
    </Section>
  );
}

export async function Handwriting() {
  const t = await getTranslations("mkt.home.hand");
  const samples: HandwritingSample[] = ["neat", "cursive", "rough", "equations", "hindi"];
  return (
    <Section labelledBy="hand-title">
      <SectionHeading id="hand-title" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {samples.map((s) => (
          <HandwritingCard key={s} sample={s} />
        ))}
        <div className="flex items-center gap-3 rounded-[var(--radius-lg)] border border-dashed border-line-strong p-6 text-body">
          <Info className="size-6 shrink-0 text-teal-700" aria-hidden />
          <p>{t("note")}</p>
        </div>
      </div>
    </Section>
  );
}

export async function ForParents() {
  const t = await getTranslations("mkt.home.parents");
  const p = await getTranslations("mkt.home.parents.phone");
  return (
    <Section tone="paper" labelledBy="parents-title">
      <div className="grid items-center gap-12 lg:grid-cols-[1fr_auto]">
        <div>
          <SectionHeading id="parents-title" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
          <CheckList items={t.raw("points") as string[]} className="mt-8 text-[17px] text-ink" />
          <figure className="mt-10 max-w-xl rounded-[var(--radius-lg)] border border-line bg-surface p-5 shadow-card">
            <figcaption className="text-sm font-semibold uppercase tracking-wider text-teal-700">{t("alertTitle")}</figcaption>
            <blockquote className="mt-3 flex gap-3 rounded-2xl rounded-tl-sm bg-teal-50 p-4 text-[17px] leading-relaxed text-ink">
              <MessageCircle className="mt-0.5 size-5 shrink-0 text-teal-700" aria-hidden />
              <p>{t("alertText")}</p>
            </blockquote>
            <p className="mt-3 text-[15px] text-body">{t("alertNote")}</p>
          </figure>
        </div>
        <PhoneFrame className="mx-auto w-72">
          <div className="rounded-2xl bg-gradient-to-br from-navy to-teal-700 p-3 text-white">
            <p className="font-display text-lg font-bold">{p("child")}</p>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {[
              [p("attendance"), p("attendanceValue")],
              [p("homework"), p("homeworkValue")],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl border border-line bg-surface p-2.5">
                <p className="text-[11px] font-medium text-muted">{k}</p>
                <p className="font-display text-xl font-bold text-navy">{v}</p>
              </div>
            ))}
          </div>
          <div className="mt-2 rounded-xl border-2 border-orange bg-surface p-2.5">
            <p className="text-[11px] font-medium text-muted">{p("marks")}</p>
            <p className="font-display text-xl font-bold text-navy">{p("marksValue")}</p>
            <p className="text-[12px] font-semibold text-teal-800">{p("copy")} →</p>
          </div>
          <p className="mt-2 rounded-xl bg-surface p-2.5 text-[12px] leading-snug text-ink">
            <span className="mr-1 inline-block size-2 rounded-full bg-teal-600" aria-hidden />
            {p("remark")}
          </p>
        </PhoneFrame>
      </div>
    </Section>
  );
}

export async function ForTeachers() {
  const t = await getTranslations("mkt.home.teachers");
  const features = t.raw("features") as TT[];
  const icons = [Eye, Users, ScanLine, ClipboardCheck];
  return (
    <Section labelledBy="teachers-title">
      <SectionHeading id="teachers-title" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1.2fr_1fr]">
        <ul className="grid gap-4 sm:grid-cols-2">
          {features.map((f, i) => {
            const Icon = icons[i];
            return (
              <li key={f.title} className="rounded-[var(--radius-lg)] border border-line bg-surface p-5 shadow-card">
                <Icon className="size-7 text-teal-700" aria-hidden />
                <h3 className="mt-3 text-lg font-semibold text-navy">{f.title}</h3>
                <p className="mt-1 text-body">{f.text}</p>
              </li>
            );
          })}
        </ul>
        <div className="rounded-[1.5rem] bg-navy p-6 text-navy-100 shadow-raised" data-on-dark="" role="img" aria-label={`${t("reviewTitle")}: ${t("reviewQ")}, 1 / 2. ${t("reviewReason")}`}>
          <p className="text-sm text-navy-200">{t("reviewTitle")}</p>
          <div className="mt-4 flex items-center gap-3 rounded-2xl bg-white/5 p-4">
            <span className="font-semibold text-white">{t("reviewQ")}</span>
            <span className="ml-auto grid size-11 place-items-center rounded-xl border border-white/25 text-2xl text-white" aria-hidden>
              −
            </span>
            <span className="font-display text-2xl font-bold text-white">
              1<span className="text-base font-medium text-navy-200"> / 2</span>
            </span>
            <span className="grid size-11 place-items-center rounded-xl border border-white/25 text-2xl text-white" aria-hidden>
              +
            </span>
          </div>
          <p className="mt-2 text-sm text-navy-200">{t("reviewReason")}</p>
          <p className="mt-5 rounded-[var(--radius-md)] bg-orange px-4 py-3 text-center font-semibold text-navy">{t("reviewApprove")}</p>
        </div>
      </div>
    </Section>
  );
}
