import { Eye, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";

import { CONFIDENCE_THRESHOLD } from "@/lib/ai-rules";

export { CONFIDENCE_THRESHOLD };

/**
 * How sure the AI is. At or above the threshold: "Confident". Below: "Please check".
 * Always a word and an icon, with the percentage.
 */
export function ConfidenceBadge({ value, threshold = CONFIDENCE_THRESHOLD, className }: { value: number; threshold?: number; className?: string }) {
  const t = useTranslations("ai");
  const pct = Math.round(value * 100);
  const sure = value >= threshold;
  return (
    <Badge tone={sure ? "success" : "warning"} icon={sure ? ShieldCheck : Eye} className={className}>
      {sure ? t("confident", { pct }) : t("pleaseCheck", { pct })}
    </Badge>
  );
}
