"use client";

import { BookCheck, Coins, Gauge, UserRoundCheck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { BarTrend } from "@/components/features/bar-trend";
import { PageHeader } from "@/components/layout/app-shell";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { LoadingCard } from "@/components/ui/feedback";
import { ProgressBar } from "@/components/ui/progress";
import { QueryView } from "@/components/ui/query-view";
import { StatTile } from "@/components/ui/stat-tile";
import type { AdminReports } from "@/lib/api";
import { useAdminReports } from "@/lib/api/hooks";
import { formatNumber, formatRupees } from "@/lib/format";

/** Admin: parents joined, homework completion by class, and AI usage and cost. */
export default function ReportsPage() {
  const t = useTranslations("admin.reports");
  const q = useAdminReports();
  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      <QueryView
        query={q}
        empty={{ title: t("empty") }}
        loading={<LoadingCard lines={12} />}
      >
        {(r) => <Reports r={r} />}
      </QueryView>
    </>
  );
}

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

function Reports({ r }: { r: AdminReports }) {
  const t = useTranslations("admin.reports");
  const locale = useLocale();
  const month = (ym: string) =>
    new Date(`${ym}-01T00:00:00`).toLocaleDateString(
      locale === "hi" ? "hi-IN" : "en-IN",
      { month: "short" },
    );
  const m = r.ai.thisMonth;
  const totalStudents = r.joined.reduce((a, j) => a + j.students, 0);
  const totalJoined = r.joined.reduce((a, j) => a + j.joined, 0);
  const hwDue = r.homework.reduce((a, h) => a + h.due, 0);
  const hwDone = r.homework.reduce((a, h) => a + h.done, 0);
  return (
    <div className="space-y-6">
      <section aria-labelledby="ai-title" className="space-y-4">
        <h2 id="ai-title" className="text-xl font-bold">
          {t("ai.title")}
        </h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile
            label={t("ai.checks")}
            value={m?.checks ?? 0}
            icon={<BookCheck aria-hidden />}
          />
          <StatTile
            label={t("ai.perCheck")}
            value={Math.round(r.ai.costPerCheckPaise * 100)}
            format={(n) => `₹${(n / 10000).toFixed(2)}`}
            icon={<Coins aria-hidden />}
          />
          <StatTile
            label={t("ai.capUsed")}
            value={r.ai.capPercent}
            suffix="%"
            icon={<Gauge aria-hidden />}
            tone={r.ai.capPercent > 80 ? "warning" : "default"}
          />
          <StatTile
            label={t("ai.toTeacher")}
            value={r.ai.teacherPercent}
            suffix="%"
            icon={<UserRoundCheck aria-hidden />}
          />
        </div>
        <Card>
          <CardHeader
            title={t("ai.chartTitle")}
            description={t("ai.chartBody", {
              cap: formatRupees(m?.capPaise ?? 0),
            })}
          />
          <CardBody>
            <BarTrend
              label={t("ai.chartTitle")}
              format={(p) => formatRupees(Math.round(p / 100) * 100)}
              limit={m ? { value: m.capPaise, label: t("ai.cap") } : undefined}
              points={r.ai.months.map((x) => ({
                label: month(x.month),
                value: x.costPaise,
                note: t("ai.note", { n: formatNumber(x.checks) }),
              }))}
            />
            <p className="mt-4 text-sm text-muted">{t("ai.sampleNote")}</p>
          </CardBody>
        </Card>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader
            title={t("joined.title")}
            description={t("joined.body", {
              joined: formatNumber(totalJoined),
              total: formatNumber(totalStudents),
              p: pct(totalJoined, totalStudents),
            })}
          />
          <CardBody>
            <ul className="space-y-4">
              {r.joined.map((j) => (
                <li key={j.group.id}>
                  <ProgressBar
                    label={j.group.name}
                    value={j.joined}
                    max={Math.max(1, j.students)}
                    tone={pct(j.joined, j.students) < 50 ? "warning" : "brand"}
                  />
                  <p className="mt-1 text-sm text-body">
                    {t("joined.row", { joined: j.joined, total: j.students })}
                    {j.pending > 0 &&
                      ` · ${t("joined.pending", { n: j.pending })}`}
                  </p>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title={t("homework.title")}
            description={t("homework.body", { p: pct(hwDone, hwDue) })}
          />
          <CardBody>
            <ul className="space-y-4">
              {r.homework.map((h) => (
                <li key={h.group.id}>
                  {h.due === 0 ? (
                    <>
                      <p className="font-medium text-ink">{h.group.name}</p>
                      <p className="text-sm text-body">{t("homework.none")}</p>
                    </>
                  ) : (
                    <>
                      <ProgressBar
                        label={h.group.name}
                        value={h.done}
                        max={h.due}
                        tone={pct(h.done, h.due) < 70 ? "warning" : "success"}
                      />
                      <p className="mt-1 text-sm text-body">
                        {t("homework.row", {
                          done: h.done,
                          due: h.due,
                          missed: h.notDone,
                          excused: h.excused,
                        })}
                      </p>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
