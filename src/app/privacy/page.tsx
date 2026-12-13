import { getTranslations } from "next-intl/server";
import { PublicShell } from "@/components/public-shell";
import { Notice } from "@/components/ui/basics";
import { PRIVACY_NOTICE_VERSION } from "@/lib/privacy";

export async function generateMetadata() {
  return { title: (await getTranslations("privacy"))("title") };
}

/** Plain-language privacy notice (PRD 16.1). DRAFT until a lawyer reviews it. */
export default async function PrivacyPage() {
  const p = await getTranslations("privacy");
  return (
    <PublicShell>
      <h1 className="text-2xl font-bold">{p("title")}</h1>
      <p className="mt-1 text-sm text-muted">{p("versionLine", { v: PRIVACY_NOTICE_VERSION })}</p>
      <div className="mt-4">
        <Notice tone="warning">{p("draft")}</Notice>
      </div>
      <dl className="mt-6 space-y-5 text-base">
        {(["what", "why", "who", "ai", "keep", "notCollected", "rights", "children", "complain"] as const).map((k) => (
          <div key={k}>
            <dt className="text-lg font-semibold text-navy">{p(`q.${k}`)}</dt>
            <dd className="mt-1">{p(`a.${k}`, { school: p("yourSchool") })}</dd>
          </div>
        ))}
      </dl>
    </PublicShell>
  );
}
