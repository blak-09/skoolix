import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  Clock,
  Eye,
  Hourglass,
  Loader2,
  MinusCircle,
  Sparkles,
  UserCheck,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type Tone = "success" | "warning" | "danger" | "info" | "neutral" | "brand";

const TONES: Record<Tone, string> = {
  success: "bg-success-bg text-success border-success-border",
  warning: "bg-warning-bg text-warning border-warning-border",
  danger: "bg-danger-bg text-danger border-danger-border",
  info: "bg-info-bg text-info border-info-border",
  neutral: "bg-cream text-ink border-line-strong",
  brand: "bg-brand-50 text-brand-800 border-brand-200",
};

/** A small label. Always words plus an icon, never colour alone. */
export function Badge({ tone = "neutral", icon: Icon, children, className }: { tone?: Tone; icon?: LucideIcon; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex max-w-full items-center gap-1 rounded-full border px-2.5 py-0.5 text-sm font-semibold leading-6", TONES[tone], className)}>
      {Icon && <Icon className="size-4 shrink-0" aria-hidden />}
      <span className="truncate">{children}</span>
    </span>
  );
}

/** Every status in the product, with its tone and icon. Labels come from messages (status.*). */
export const STATUS_STYLE = {
  // homework (parent and teacher views)
  pending: { tone: "info", icon: Clock },
  not_submitted: { tone: "warning", icon: AlertTriangle },
  submitted: { tone: "info", icon: CircleDashed },
  checking: { tone: "info", icon: Loader2 },
  checked: { tone: "success", icon: CheckCircle2 },
  checked_ai: { tone: "success", icon: Sparkles },
  needs_teacher: { tone: "warning", icon: Eye },
  excused: { tone: "neutral", icon: MinusCircle },
  late: { tone: "warning", icon: Clock },
  // tests
  ai_done: { tone: "info", icon: Sparkles },
  approved: { tone: "success", icon: UserCheck },
  in_review: { tone: "warning", icon: Eye },
  published: { tone: "success", icon: CheckCircle2 },
  draft: { tone: "neutral", icon: CircleDashed },
  // parent links and meetings
  waiting: { tone: "warning", icon: Hourglass },
  confirmed: { tone: "success", icon: CheckCircle2 },
  declined: { tone: "neutral", icon: XCircle },
  rejected: { tone: "danger", icon: XCircle },
  // attendance
  present: { tone: "success", icon: CheckCircle2 },
  absent: { tone: "danger", icon: XCircle },
} as const satisfies Record<string, { tone: Tone; icon: LucideIcon }>;

export type StatusKey = keyof typeof STATUS_STYLE;

export function StatusBadge({ status, className }: { status: StatusKey; className?: string }) {
  const t = useTranslations("status");
  const s = STATUS_STYLE[status];
  return (
    <Badge tone={s.tone} icon={s.icon} className={cn(status === "checking" && "[&_svg]:animate-spin", className)}>
      {t(status)}
    </Badge>
  );
}
