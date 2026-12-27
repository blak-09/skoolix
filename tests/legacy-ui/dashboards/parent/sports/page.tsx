"use client";

import { Award, Printer, Trophy } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { ChildScope } from "@/components/parent/child-scope";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Modal } from "@/components/ui/dialog";
import { LoadingCard } from "@/components/ui/feedback";
import { QueryView } from "@/components/ui/query-view";
import type { ChildSummary } from "@/lib/api";
import { useOrg, useParentSports } from "@/lib/api/hooks";
import type { SportsEntry } from "@/lib/api/types";
import { formatDate } from "@/lib/format";

export default function ParentSportsPage() {
  const t = useTranslations("parent.sports");
  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      <ChildScope>{(child) => <SportsBody child={child} />}</ChildScope>
    </>
  );
}

function SportsBody({ child }: { child: ChildSummary }) {
  const t = useTranslations("parent.sports");
  const q = useParentSports(child.student.id);
  const [cert, setCert] = useState<SportsEntry | null>(null);
  return (
    <QueryView query={q} empty={{ title: t("emptyTitle"), body: t("emptyBody"), icon: <Trophy aria-hidden /> }} loading={<LoadingCard lines={3} />}>
      {(list) => (
        <>
          <ul className="grid gap-3 sm:grid-cols-2">
            {list.map((s) => (
              <li key={s.id}>
                <Card as="article" className="flex h-full flex-col gap-3 p-5">
                  <div className="flex items-start gap-3">
                    <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-orange-50 text-orange-800">
                      <Trophy className="size-5" />
                    </span>
                    <div>
                      <h2 className="text-lg font-bold text-navy">{s.event}</h2>
                      <p className="font-semibold text-ink">{s.result}</p>
                      <p className="text-sm text-muted">{formatDate(s.date)}</p>
                    </div>
                  </div>
                  {s.hasCertificate && (
                    <Button variant="secondary" className="mt-auto self-start" icon={<Award aria-hidden />} onClick={() => setCert(s)}>
                      {t("certificate")}
                    </Button>
                  )}
                </Card>
              </li>
            ))}
          </ul>
          <Modal
            open={!!cert}
            onOpenChange={(o) => !o && setCert(null)}
            title={t("certificate")}
            className="max-w-xl"
            footer={
              <Button icon={<Printer aria-hidden />} onClick={() => window.print()}>
                {t("print")}
              </Button>
            }
          >
            {cert && <Certificate entry={cert} name={child.student.name} />}
          </Modal>
        </>
      )}
    </QueryView>
  );
}

function Certificate({ entry, name }: { entry: SportsEntry; name: string }) {
  const t = useTranslations("parent.sports");
  const org = useOrg();
  return (
    <div className="rounded-[var(--radius-md)] border-4 border-double border-brand-600 bg-paper p-6 text-center">
      <p className="text-sm font-semibold uppercase tracking-widest text-teal-700">{org.data?.name}</p>
      <p className="mt-3 font-display text-2xl font-bold text-navy">{t("certTitle")}</p>
      <p className="mt-4 text-body">{t("certLine")}</p>
      <p className="mt-1 font-hand text-4xl text-navy">{name}</p>
      <p className="mt-3 text-lg text-ink">
        <strong>{entry.result}</strong> · {entry.event}
      </p>
      <p className="mt-2 text-sm text-muted">{formatDate(entry.date)}</p>
      <p className="mt-4 text-xs text-muted">{t("certSample")}</p>
    </div>
  );
}
