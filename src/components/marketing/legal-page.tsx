import { AlertTriangle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PlaceholderTag } from "./section";

/** Privacy policy and terms: numbered sections with a table of contents. Draft until a lawyer signs off. */
export async function LegalPage({ ns }: { ns: "privacy" | "terms" }) {
  const t = await getTranslations(`mkt.${ns}`);
  const l = await getTranslations("mkt.legal");
  const tags = await getTranslations("mkt.tags");
  const sections = t.raw("sections") as { title: string; body: string[] }[];
  return (
    <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
      <h1 id="page-title" className="font-display text-4xl font-bold text-s-text sm:text-5xl">
        {t("title")}
      </h1>
      <p className="mt-3 text-s-muted">{l("updated", { date: "13/12/2026" })}</p>
      <p className="mt-6 flex flex-wrap items-center gap-2 rounded-[14px] border border-dashed border-[#FFB347]/50 bg-[#FFB347]/10 p-4 text-s-text" role="note">
        <AlertTriangle className="size-5 text-s-accent-2" aria-hidden />
        <PlaceholderTag>{tags("draft")}</PlaceholderTag> {l("draftNotice")}
      </p>
      <div className="mt-10 grid gap-10 lg:grid-cols-[16rem_1fr]">
        <nav aria-label={l("toc")} className="lg:sticky lg:top-24 lg:self-start">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-s-muted">{l("toc")}</h2>
          <ul className="mt-3 space-y-1">
            {sections.map((s, i) => (
              <li key={s.title}>
                <a href={`#s${i + 1}`} className="inline-flex min-h-11 items-center text-base text-s-accent hover:underline">
                  {i + 1}. {s.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="max-w-3xl space-y-10">
          {sections.map((s, i) => (
            <section key={s.title} id={`s${i + 1}`} className="scroll-mt-24" aria-labelledby={`s${i + 1}-h`}>
              <h2 id={`s${i + 1}-h`} className="font-display text-2xl font-bold text-s-text">
                {i + 1}. {s.title}
              </h2>
              {s.body.map((p) => (
                <p key={p} className="mt-3 text-lg leading-relaxed text-s-text">
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
