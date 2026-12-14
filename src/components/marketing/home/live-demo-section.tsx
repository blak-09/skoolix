import { getTranslations } from "next-intl/server";
import { Stage, StageBadge, StageHeading } from "../stage";
import type { LiveDemoText } from "./live-demo";
import { LiveDemoLazy } from "./live-demo-lazy";

export async function LiveDemoSection() {
  const t = await getTranslations("mkt.home.demo");
  const hero = await getTranslations("mkt.home.hero");
  const tags = await getTranslations("mkt.tags");
  const keys = ["play", "pause", "restart", "replay", "stepOf", "stepsLabel", "quality", "reading", "read", "sure", "key", "rubric", "match", "noMatch", "feedbackTitle", "feedback", "resultTitle", "resultPending", "resultApproved", "approve", "total", "sampleNote"] as const;
  const text = Object.fromEntries(keys.map((k) => [k, t.raw(k) as string])) as Omit<LiveDemoText, "steps" | "checks" | "sheetAlt" | "sampleTag">;
  return (
    <Stage id="live-demo" labelledBy="demo-title">
      <StageHeading id="demo-title" badge={<StageBadge label={t("eyebrow")}>{t("badgeText")}</StageBadge>} title={t("titleMain")} accent={t("titleAccent")} lead={t("lead")} />
      <div className="mt-12">
        <LiveDemoLazy
          text={{ ...text, steps: t.raw("steps") as LiveDemoText["steps"], checks: t.raw("checks") as string[], sheetAlt: hero("sheetAlt"), sampleTag: tags("sample") }}
        />
      </div>
    </Stage>
  );
}
