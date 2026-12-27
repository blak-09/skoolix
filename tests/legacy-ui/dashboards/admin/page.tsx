"use client";

import {
  ArrowRight,
  BookCheck,
  KeyRound,
  Printer,
  ScrollText,
  TriangleAlert,
  UserCheck,
  UserPlus,
  Users,
  UsersRound,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { AuditRow } from "@/components/admin/audit-row";
import { PageHeader } from "@/components/layout/app-shell";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { LoadingCard } from "@/components/ui/feedback";
import { ProgressBar } from "@/components/ui/progress";
import { QueryView } from "@/components/ui/query-view";
import { StatTile } from "@/components/ui/stat-tile";
import { cn } from "@/lib/cn";
import { useAdminDashboard } from "@/lib/api/hooks";
import { formatRupees } from "@/lib/format";

/** Admin dashboard: the numbers, what needs the admin, the join code, AI cost and recent activity. */
export default function AdminDashboardPage() {
  const t = useTranslations("adminHome");
  const q = useAdminDashboard();
  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      <QueryView
        query={q}
        empty={{ title: t("emptyTitle"), body: t("emptyBody") }}
        loading={<LoadingCard lines={8} />}
      >
        {(d) => {
          const needs = [
            d.pendingRequests > 0 && {
              href: "/admin/requests",
              icon: UserCheck,
              text: t("needs.requests", { n: d.pendingRequests }),
              sub: d.mismatchedRequests
                ? t("needs.mismatch", { n: d.mismatchedRequests })
                : undefined,
            },
            d.groupsWithoutClassTeacher > 0 && {
              href: "/admin/groups",
              icon: TriangleAlert,
              text: t(
                d.orgType === "school"
                  ? "needs.noClassTeacher"
                  : "needs.noBatchTeacher",
                { n: d.groupsWithoutClassTeacher },
              ),
            },
            d.invitedTeachers > 0 && {
              href: "/admin/teachers",
              icon: UserPlus,
              text: t("needs.invited", { n: d.invitedTeachers }),
            },
          ].filter(Boolean) as {
            href: string;
            icon: typeof UserCheck;
            text: string;
            sub?: string;
          }[];
          const capShare = d.aiCapPaise
            ? d.aiCostThisMonthPaise / d.aiCapPaise
            : 0;
          return (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                <StatTile
                  label={t("students")}
                  value={d.students}
                  icon={<Users aria-hidden />}
                />
                <StatTile
                  label={t("teachers")}
                  value={d.teachers}
                  icon={<UsersRound aria-hidden />}
                />
                <StatTile
                  label={t("parentsJoined")}
                  value={d.parentsJoinedPercent}
                  suffix="%"
                  icon={<UserCheck aria-hidden />}
                />
                <StatTile
                  label={t("checked")}
                  value={d.copiesCheckedThisMonth}
                  icon={<BookCheck aria-hidden />}
                  tone="success"
                />
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <Card
                  className={cn(
                    needs.length > 0 && "border-l-4 border-l-orange-400",
                  )}
                >
                  <CardHeader
                    title={t("needs.title")}
                    description={
                      needs.length ? t("needs.intro") : t("needs.none")
                    }
                  />
                  {needs.length > 0 && (
                    <ul className="divide-y divide-line border-t border-line">
                      {needs.map((n) => (
                        <li key={n.href}>
                          <Link
                            href={n.href}
                            className="flex min-h-14 items-center gap-3 px-5 py-3 hover:bg-brand-50"
                          >
                            <n.icon
                              className="size-5 shrink-0 text-orange-700"
                              aria-hidden
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block font-semibold text-navy">
                                {n.text}
                              </span>
                              {n.sub && (
                                <span className="block text-sm text-body">
                                  {n.sub}
                                </span>
                              )}
                            </span>
                            <ArrowRight
                              className="size-5 shrink-0 text-muted"
                              aria-hidden
                            />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>

                <Card>
                  <CardHeader
                    title={t("joinCode")}
                    description={t("joinCodeHint")}
                    icon={<KeyRound aria-hidden />}
                  />
                  <CardBody>
                    <p className="font-display text-4xl font-bold tracking-[0.25em] text-navy">
                      {d.joinCode}
                    </p>
                    <Link
                      href="/admin/letter"
                      className={cn(
                        buttonVariants({ variant: "secondary" }),
                        "mt-4",
                      )}
                    >
                      <Printer aria-hidden />
                      {t("printLetter")}
                    </Link>
                  </CardBody>
                </Card>

                <Card>
                  <CardHeader
                    title={t("aiCost")}
                    description={t("aiCostHint")}
                  />
                  <CardBody>
                    <p className="mb-3 font-display text-3xl font-bold text-navy">
                      {formatRupees(d.aiCostThisMonthPaise)}{" "}
                      <span className="text-base font-medium text-muted">
                        / {formatRupees(d.aiCapPaise)}
                      </span>
                    </p>
                    <ProgressBar
                      label={t("capUsed")}
                      value={d.aiCostThisMonthPaise}
                      max={d.aiCapPaise}
                      tone={capShare > 0.8 ? "warning" : "brand"}
                    />
                    <Link
                      href="/admin/reports"
                      className={cn(
                        buttonVariants({ variant: "link" }),
                        "mt-3",
                      )}
                    >
                      {t("seeReports")}
                    </Link>
                  </CardBody>
                </Card>

                <Card>
                  <CardHeader
                    title={t("recent")}
                    icon={<ScrollText aria-hidden />}
                    action={
                      <Link
                        href="/admin/audit"
                        className={buttonVariants({ variant: "link" })}
                      >
                        {t("seeAll")}
                      </Link>
                    }
                  />
                  <ul className="divide-y divide-line border-t border-line">
                    {d.recentAudit.map((a) => (
                      <AuditRow key={a.id} a={a} compact />
                    ))}
                  </ul>
                </Card>
              </div>
            </div>
          );
        }}
      </QueryView>
    </>
  );
}
