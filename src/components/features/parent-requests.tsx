"use client";

import { Check, TriangleAlert, UserPlus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LoadingCard } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/field";
import { QueryView } from "@/components/ui/query-view";
import { toast } from "@/components/ui/toast";
import { decideParentRequest, type ParentRequest } from "@/lib/api";
import { useApiMutation, useParentRequests } from "@/lib/api/hooks";
import { formatDate } from "@/lib/format";

/**
 * Parents asking to join, with the admission-number check. Used by the class
 * teacher (their own class) and the admin (everyone). BACKEND: the same rule is
 * enforced by row-level security on parent_links.
 */
export function ParentRequestList() {
  const t = useTranslations("teacher.req");
  const q = useParentRequests();
  return (
    <QueryView
      query={q}
      empty={{
        title: t("empty"),
        body: t("emptyBody"),
        icon: <UserPlus aria-hidden />,
      }}
      loading={<LoadingCard lines={6} />}
    >
      {(rows) => (
        <ul className="grid gap-4 lg:grid-cols-2">
          {rows.map((r) => (
            <Request key={r.link.id} r={r} />
          ))}
        </ul>
      )}
    </QueryView>
  );
}

function Request({ r }: { r: ParentRequest }) {
  const t = useTranslations("teacher.req");
  const tj = useTranslations("join");
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const decide = useApiMutation(decideParentRequest);
  const go = (d: "approved" | "rejected") =>
    decide.mutate([r.link.id, d, d === "rejected" ? reason : ""], {
      onSuccess: () =>
        toast(
          d === "approved"
            ? t("approvedToast", { name: r.parentName })
            : t("rejectedToast"),
          { tone: "success" },
        ),
      onError: () => toast(t("failed"), { tone: "warning" }),
    });
  return (
    <Card as="li" className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-navy">{r.parentName}</p>
          <p className="text-sm text-body">
            {tj(`relationships.${r.link.relationship}`)} · {r.phoneMasked} ·{" "}
            {t("asked", { date: formatDate(r.link.requestedAt) })}
          </p>
        </div>
        {r.matches ? (
          <Badge tone="success" icon={Check}>
            {t("match")}
          </Badge>
        ) : (
          <Badge tone="warning" icon={TriangleAlert}>
            {t("mismatch")}
          </Badge>
        )}
      </div>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-body">
        <dt>{t("typed")}</dt>
        <dd className="font-semibold text-ink">{r.link.admissionNoEntered}</dd>
        <dt>{t("record")}</dt>
        <dd className="font-semibold text-ink">
          {r.student
            ? `${r.student.name} · ${r.group?.name} · ${r.student.admissionNo}`
            : t("noRecord")}
        </dd>
      </dl>
      {!r.matches && (
        <p className="mt-3 rounded-[var(--radius-md)] bg-warning-bg p-3 text-ink">
          {t("mismatchBody")}
        </p>
      )}
      {rejecting ? (
        <div className="mt-4 space-y-3">
          <Field label={t("reason")} hint={t("reasonHint")}>
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={200}
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="danger"
              loading={decide.isPending}
              onClick={() => go("rejected")}
            >
              {t("rejectConfirm")}
            </Button>
            <Button variant="ghost" onClick={() => setRejecting(false)}>
              {t("cancel")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            icon={<Check aria-hidden />}
            disabled={!r.matches}
            loading={decide.isPending}
            onClick={() => go("approved")}
          >
            {t("approve")}
          </Button>
          <Button
            variant="ghost"
            icon={<X aria-hidden />}
            onClick={() => setRejecting(true)}
          >
            {t("reject")}
          </Button>
        </div>
      )}
    </Card>
  );
}
