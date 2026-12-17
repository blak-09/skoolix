"use client";

import { CheckCheck, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { approveConfidentTestCopies, approveReadyHomework, publishTest } from "@/app/(live)/live/actions";

/** The one tap that saves the teacher's evening: approve every copy the AI was sure about. */
export function ApproveAll({ kind, workId, n }: { kind: "homework" | "test"; workId: string; n: number }) {
  const t = useTranslations("live.review");
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant="cta"
      size="lg"
      block
      icon={<CheckCheck />}
      loading={pending}
      onClick={() =>
        start(async () => {
          const out = kind === "homework" ? await approveReadyHomework(workId) : await approveConfidentTestCopies(workId);
          toast(out.ok ? t("approvedN", { n: out.n ?? 0 }) : t("saveFailed"), { tone: out.ok ? "success" : "warning" });
          router.refresh();
        })
      }
    >
      {t("approveAll", { n })}
    </Button>
  );
}

export function PublishTest({ testId, n }: { testId: string; n: number }) {
  const t = useTranslations("live.review");
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      variant="primary"
      size="lg"
      block
      icon={<Send />}
      loading={pending}
      onClick={() =>
        start(async () => {
          const out = await publishTest(testId);
          toast(out.ok ? t("publishedN", { n: out.n ?? 0 }) : t(out.message === "not_ready" ? "notReady" : "saveFailed"), { tone: out.ok ? "success" : "warning" });
          router.refresh();
        })
      }
    >
      {t("publish", { n })}
    </Button>
  );
}
