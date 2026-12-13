import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PublicShell } from "@/components/public-shell";
import { ActionForm, SubmitButton } from "@/components/ui/form";
import { getDb } from "@/lib/db";
import { getViewer } from "@/lib/viewer";
import { PRIVACY_NOTICE_VERSION } from "@/lib/privacy";
import { ConsentChecks } from "./consent-checks";
import { acceptAndRequest, readJoinDetails } from "../actions";

export async function generateMetadata() {
  return { title: (await getTranslations("consent"))("title") };
}

/**
 * Consent first (rule 11, PRD 16): the parent reads the notice for this school
 * and accepts it before any request exists. AI checking and WhatsApp are
 * separate, optional choices (not bundled).
 */
export default async function ConsentPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  const details = await readJoinDetails();
  if (!details) redirect("/join");
  const db = await getDb();
  const [org] = await db.asUser({ userId: viewer.userId, ip: viewer.ip }, (tx) =>
    tx.query<{ name: string }>("select name from public.lookup_join_code($1)", [details.code]),
  );
  if (!org) redirect("/join");
  const t = await getTranslations("consent");
  const p = await getTranslations("privacy");

  return (
    <PublicShell>
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <p className="mt-1 text-base text-muted">{t("intro", { school: org.name })}</p>

      <section aria-labelledby="notice-summary" className="mt-6 space-y-3 rounded-xl border border-line bg-paper p-5 text-base">
        <h2 id="notice-summary" className="text-lg font-semibold">
          {t("summaryTitle")}
        </h2>
        <dl className="space-y-3">
          {(["what", "why", "who", "ai", "keep", "rights", "complain"] as const).map((k) => (
            <div key={k}>
              <dt className="font-semibold text-navy">{p(`q.${k}`)}</dt>
              <dd className="text-ink">{p(`a.${k}`, { school: org.name })}</dd>
            </div>
          ))}
        </dl>
        <p>
          <Link href="/privacy" target="_blank" className="font-semibold text-teal underline underline-offset-4">
            {t("readFull")}
          </Link>{" "}
          <span className="text-sm text-muted">({t("version", { v: PRIVACY_NOTICE_VERSION })})</span>
        </p>
      </section>

      <div className="mt-6 rounded-xl border border-line bg-paper p-5">
        <ActionForm action={acceptAndRequest}>
          <ConsentChecks />
          <SubmitButton>{t("acceptAndSend")}</SubmitButton>
        </ActionForm>
      </div>
    </PublicShell>
  );
}
