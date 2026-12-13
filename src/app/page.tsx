import { getTranslations } from "next-intl/server";
import { PublicShell } from "@/components/public-shell";
import { LinkButton } from "@/components/ui/basics";
import { getViewer } from "@/lib/viewer";

export default async function Landing() {
  const t = await getTranslations("landing");
  const viewer = await getViewer();
  return (
    <PublicShell narrow={false}>
      <section className="grid items-center gap-8 py-6 md:grid-cols-2">
        <div>
          <p className="font-semibold uppercase tracking-wide text-teal">{t("eyebrow")}</p>
          <h1 className="mt-2 text-4xl font-bold sm:text-5xl">{t("headline")}</h1>
          <p className="mt-4 text-lg text-muted">{t("sub")}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {viewer ? (
              <LinkButton href="/home">{t("open")}</LinkButton>
            ) : (
              <>
                <LinkButton href="/login">{t("login")}</LinkButton>
                <LinkButton href="/join" variant="secondary">
                  {t("join")}
                </LinkButton>
              </>
            )}
          </div>
        </div>
        <ol className="space-y-3">
          {(["one", "two", "three"] as const).map((k, i) => (
            <li key={k} className="flex gap-4 rounded-xl border border-line bg-paper p-4">
              <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange font-display text-lg font-bold text-navy">
                {i + 1}
              </span>
              <div>
                <p className="font-semibold text-navy">{t(`how.${k}.title`)}</p>
                <p className="text-base text-muted">{t(`how.${k}.body`)}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </PublicShell>
  );
}
