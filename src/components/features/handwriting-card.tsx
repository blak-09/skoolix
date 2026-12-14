import { useTranslations } from "next-intl";
import type { HandwritingStyle, Locale, SheetPage } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { RULE_GAP, RULE_TOP } from "@/lib/fixtures/sheet-geometry";
import { CONFIDENCE_THRESHOLD, ConfidenceBadge } from "./confidence-badge";
import { SheetImage } from "./sheet-image";

export type HandwritingSample = "neat" | "cursive" | "rough" | "equations" | "hindi";

const SAMPLES: Record<HandwritingSample, { style: HandwritingStyle; lang: Locale; lines: string[]; confidence: number }> = {
  neat: { style: "neat", lang: "en", lines: ["1)  3/4", "2)  4/6 = 2/3", "3)  5/6"], confidence: 0.97 },
  cursive: { style: "cursive", lang: "en", lines: ["1)  Carbon dioxide", "2)  In the leaves", "3)  Pitcher plant"], confidence: 0.91 },
  rough: { style: "rough", lang: "en", lines: ["1)  x = 8", "2)  x = 9", "3)  2x = 16, x = 8"], confidence: 0.78 },
  equations: { style: "neat", lang: "en", lines: ["1)  2H₂ + O₂ → 2H₂O", "2)  x² − 9 = 0", "3)  x = 3 or −3"], confidence: 0.9 },
  hindi: { style: "neat", lang: "hi", lines: ["उत्तर: पौधे सूर्य के प्रकाश,", "जल और कार्बन डाइऑक्साइड", "से भोजन बनाते हैं।"], confidence: 0.86 },
};

/**
 * A small sample of one handwriting style, with how sure the AI is about reading it.
 * `site`: the public website's dark/light glass look; `lowNote` is shown when the AI is not sure.
 */
export function HandwritingCard({ sample, className, site, lowNote }: { sample: HandwritingSample; className?: string; site?: boolean; lowNote?: string }) {
  const t = useTranslations("handwriting");
  const s = SAMPLES[sample];
  const page: SheetPage = {
    id: `hw-${sample}`,
    pageNo: 1,
    style: s.style,
    lang: s.lang,
    tilt: sample === "rough" ? -1.2 : sample === "cursive" ? 0.8 : -0.4,
    header: "",
    lines: s.lines.map((text, i) => ({ text, y: RULE_TOP + RULE_GAP * (i + 1) - 40, x: 30 })),
    annotations: [],
    quality: { blurry: false, dark: false, cropped: false, score: 0.95 },
  };
  return (
    <figure className={cn("overflow-hidden rounded-[var(--radius-lg)]", site ? "s-glass" : "border border-line bg-surface shadow-card", className)}>
      <SheetImage page={page} showAnnotations={false} title={t("alt", { style: t(sample) })} crop={{ x: 40, y: 92, w: 420, h: 180 }} />
      <figcaption className={cn("flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3", site ? "border-s-border" : "border-line")}>
        <span className={cn("font-semibold", site ? "text-s-text" : "text-navy")}>{t(sample)}</span>
        <ConfidenceBadge value={s.confidence} />
        {lowNote && s.confidence < CONFIDENCE_THRESHOLD && <span className="w-full text-base text-s-accent-2">→ {lowNote}</span>}
      </figcaption>
    </figure>
  );
}
