import { getTranslations } from "next-intl/server";
import type { ParentRequestRow } from "@/lib/data/admin";
import { formatDate } from "@/lib/format";
import { Badge, EmptyState } from "@/components/ui/basics";
import { DecisionForm } from "./parent-request-decision";

/** A6: parent link requests. Pending first, each with approve and reject (with a reason). */
export async function ParentRequests({ rows, canRevoke }: { rows: ParentRequestRow[]; canRevoke: boolean }) {
  const t = await getTranslations("links");
  const pending = rows.filter((r) => r.status === "pending");
  const decided = rows.filter((r) => r.status !== "pending");

  const statusBadge = (s: ParentRequestRow["status"]) =>
    s === "approved" ? (
      <Badge tone="success">{t("status.approved")}</Badge>
    ) : s === "rejected" ? (
      <Badge tone="danger">{t("status.rejected")}</Badge>
    ) : s === "revoked" ? (
      <Badge tone="neutral">{t("status.revoked")}</Badge>
    ) : (
      <Badge tone="warning">{t("status.pending")}</Badge>
    );

  const who = (r: ParentRequestRow) => (
    <div className="min-w-0 flex-1 space-y-1">
      <p className="text-lg font-semibold text-navy">
        {t("asks", { parent: r.parent_name ?? r.parent_email ?? "—", relationship: t(`rel.${r.relationship}`), student: r.student_name })}
      </p>
      <p className="text-base text-muted">
        {t("details", { admission: r.admission_no, group: r.group_name ?? "—", date: formatDate(r.requested_at) })}
      </p>
      <p className="text-sm text-muted">
        {r.parent_email}
        {r.parent_phone && <> · {r.parent_phone}</>}
      </p>
      {r.siblings_linked > 0 && <p className="text-sm text-muted">{t("otherParents", { n: r.siblings_linked })}</p>}
    </div>
  );

  return (
    <div className="space-y-8">
      <section aria-labelledby="pending-title">
        <h2 id="pending-title" className="mb-3 text-xl font-semibold">
          {t("pendingTitle", { n: pending.length })}
        </h2>
        {pending.length === 0 ? (
          <EmptyState title={t("noPending")} body={t("noPendingBody")} />
        ) : (
          <ul className="space-y-3">
            {pending.map((r) => (
              <li key={r.id} className="rounded-xl border border-line bg-paper p-4">
                <div className="flex flex-wrap items-start gap-3">
                  {who(r)}
                  {statusBadge(r.status)}
                </div>
                <DecisionForm linkId={r.id} mode="pending" />
              </li>
            ))}
          </ul>
        )}
      </section>

      {decided.length > 0 && (
        <section aria-labelledby="decided-title">
          <h2 id="decided-title" className="mb-3 text-xl font-semibold">
            {t("decidedTitle")}
          </h2>
          <ul className="divide-y divide-line rounded-xl border border-line bg-paper">
            {decided.map((r) => (
              <li key={r.id} className="p-4">
                <div className="flex flex-wrap items-start gap-3">
                  {who(r)}
                  {statusBadge(r.status)}
                </div>
                {r.decision_reason && <p className="mt-2 text-base">{t("reasonWas", { reason: r.decision_reason })}</p>}
                {canRevoke && r.status === "approved" && <DecisionForm linkId={r.id} mode="approved" />}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
