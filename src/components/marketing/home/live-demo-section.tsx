import { getTranslations } from "next-intl/server";
import { Section, SectionHeading } from "../section";
import type { LiveDemoText } from "./live-demo";
import { LiveDemoLazy } from "./live-demo-lazy";

export async function LiveDemoSection() {
  const t = await getTranslations("mkt.home.demo");
  const hero = await getTranslations("mkt.home.hero");
  const tags = await getTranslations("mkt.tags");
  const keys = ["play", "pause", "restart", "stepOf", "quality", "reading", "read", "sure", "key", "rubric", "resultTitle", "resultPending", "resultApproved", "approve", "total", "sampleNote"] as const;
  const text = Object.fromEntries(keys.map((k) => [k, t.raw(k) as string])) as Omit<LiveDemoText, "steps" | "sheetAlt">;
  return (
    <Section id="live-demo" tone="navy" labelledBy="demo-title">
      <SectionHeading id="demo-title" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} onDark />
      <div className="mt-10">
        <LiveDemoLazy text={{ ...text, steps: t.raw("steps") as LiveDemoText["steps"], sheetAlt: hero("sheetAlt"), sampleTag: tags("sample") }} />
      </div>
    </Section>
  );
}
