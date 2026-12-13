import { getTranslations } from "next-intl/server";
import { inArea, requireArea } from "@/lib/area";
import { formatDate } from "@/lib/format";
import { Badge, Card, EmptyState, LinkButton, Notice, PageHeader } from "@/components/ui/basics";

export async function generateMetadata() {
  return { title: (await getTranslations("nav"))("myChildren") };
}

/**
 * P3: the child first. Approved children show as cards. Pending and rejected
 * requests show their status (and the school's reason), but no child data:
 * the database returns no student rows until the link is approved.
 */
export default async function ParentHome() {
  if (!(await requireArea("parent"))) return null;
  const t = await getTranslations("parent");
  const { children, requests } = await inArea("parent", async (tx, { org, viewer }) => {
    const children = await tx.query<{ id: string; full_name: string; admission_no: string; group_name: string | null }>(
      `select s.id, s.full_name, s.admission_no,
              (select g.name from public.enrollments e join public.groups g on g.id = e.group_id
                where e.student_id = s.id order by e.created_at desc limit 1) as group_name
       from public.students s where s.org_id = $1 order by s.full_name`,
      [org.org_id],
    );
    const requests = await tx.query<{ id: string; status: string; requested_at: Date; decision_reason: string | null; relationship: string }>(
      `select id, status, requested_at, decision_reason, relationship from public.parent_links
       where parent_id = $1 and org_id = $2 and status <> 'approved' order by requested_at desc`,
      [viewer.userId, org.org_id],
    );
    return { children, requests };
  });

  return (
    <>
      <PageHeader title={t("title")} />
      {children.length === 0 && requests.length === 0 && (
        <EmptyState title={t("emptyTitle")} body={t("emptyBody")} action={<LinkButton href="/join">{t("addChild")}</LinkButton>} />
      )}

      {children.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2">
          {children.map((c) => (
            <li key={c.id}>
              <Card>
                <p className="font-display text-2xl font-bold text-navy">{c.full_name}</p>
                <p className="text-base text-muted">
                  {t("classLine", { group: c.group_name ?? "—", admission: c.admission_no })}
                </p>
                <div className="mt-4">
                  <Notice tone="success">{t("allGood")}</Notice>
                </div>
                <p className="mt-3 text-sm text-muted">{t("comingSoon")}</p>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {requests.length > 0 && (
        <section aria-labelledby="req-title" className="mt-8">
          <h2 id="req-title" className="mb-3 text-xl font-semibold">
            {t("requestsTitle")}
          </h2>
          <ul className="space-y-3">
            {requests.map((r) => (
              <li key={r.id} className="rounded-xl border border-line bg-paper p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-base">{t("requestedOn", { date: formatDate(r.requested_at) })}</span>
                  {r.status === "pending" && <Badge tone="warning">{t("waiting")}</Badge>}
                  {r.status === "rejected" && <Badge tone="danger">{t("rejected")}</Badge>}
                  {r.status === "revoked" && <Badge tone="neutral">{t("revoked")}</Badge>}
                </div>
                {r.status === "pending" && <p className="mt-2 text-base text-muted">{t("waitingBody")}</p>}
                {r.decision_reason && <p className="mt-2 text-base">{t("schoolSaid", { reason: r.decision_reason })}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
