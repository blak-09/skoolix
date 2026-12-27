"use client";

import { ArrowLeft, Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { OrgLogo } from "@/components/admin/org-logo";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LoadingCard } from "@/components/ui/feedback";
import { QueryView } from "@/components/ui/query-view";
import { cn } from "@/lib/cn";
import { useParentLetter } from "@/lib/api/hooks";
import { formatDate } from "@/lib/format";

/** A one-page letter for parents with the join code, ready to print and send home. */
export default function ParentLetterPage() {
  const t = useTranslations("admin.letter");
  const q = useParentLetter();
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href="/admin"
          className={cn(
            buttonVariants({ variant: "ghost", size: "compact" }),
            "-ml-3",
          )}
        >
          <ArrowLeft aria-hidden />
          {t("back")}
        </Link>
        <Button icon={<Printer aria-hidden />} onClick={() => window.print()}>
          {t("print")}
        </Button>
      </div>
      <QueryView
        query={q}
        isEmpty={() => false}
        empty={{ title: "" }}
        loading={<LoadingCard lines={8} />}
      >
        {({ org, at }) => (
          <Card
            as="article"
            className="mx-auto max-w-2xl p-6 sm:p-10 print:max-w-none print:border-0 print:shadow-none"
          >
            <header className="flex items-center gap-4 border-b border-line pb-5">
              <OrgLogo org={org} size="lg" />
              <div className="min-w-0">
                <h1 className="text-2xl font-bold">{org.name}</h1>
                <p className="text-body">{org.city}</p>
              </div>
            </header>
            <p className="mt-5 text-body">{formatDate(at)}</p>
            <h2 className="mt-4 text-xl font-bold">{t("heading")}</h2>
            <p className="mt-3 text-ink">{t("dear")}</p>
            <p className="mt-2 text-ink">{t("body", { org: org.name })}</p>
            <ol className="mt-5 list-decimal space-y-2 pl-6 text-ink">
              <li>{t("step1")}</li>
              <li>{t("step2")}</li>
              <li>{t("step3")}</li>
              <li>{t("step4")}</li>
            </ol>
            <div className="mt-6 rounded-[var(--radius-lg)] border-2 border-dashed border-brand-300 bg-brand-50 p-5 text-center">
              <p className="text-body">{t("codeLabel")}</p>
              <p className="mt-1 font-display text-4xl font-bold tracking-[0.3em] text-navy">
                {org.joinCode}
              </p>
              <p className="mt-2 text-sm text-body">{t("admissionNote")}</p>
            </div>
            <p className="mt-6 text-sm text-body">{t("privacy")}</p>
            <p className="mt-6 text-ink">{t("signoff")}</p>
            <p className="font-semibold text-ink">{org.name}</p>
          </Card>
        )}
      </QueryView>
    </>
  );
}
