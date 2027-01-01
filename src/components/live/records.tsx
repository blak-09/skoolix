import { getTranslations } from "next-intl/server";
import { attendance, attendanceSummary, latestRecords } from "@/server/data/class-records";
import { asViewer, type liveArea } from "@/server/live";

export async function Records({ area, group = null, student = null, kind = null }: {
  area: NonNullable<Awaited<ReturnType<typeof liveArea>>>; group?: string | null; student?: string | null; kind?: "remark"|"meeting"|"sports"|"attendance"|null;
}) {
  const t = await getTranslations("live.records");
  const [summary, items] = await asViewer(area.viewer, tx => Promise.all([
    kind && kind!=="attendance"?[]:attendanceSummary(tx, area.org.org_id, group, student),
    latestRecords(tx, area.org.org_id, group, student,kind),
  ]));
  if(kind && kind!=="attendance")return <section className="mt-5 grid gap-3">
    <h3 className="text-xl font-bold">{t(kind)}</h3>
    {!items.length && <p>No entries yet.</p>}
    {items.map(r=><article key={r.id} className="rounded-xl border border-line bg-white p-4"><time className="text-sm text-muted">{r.day}</time>{!student && <strong className="ml-2">{r.name}</strong>}<p>{r.note}</p></article>)}
  </section>;
  return <section className="mt-6 grid gap-3">
    <h2 className="text-xl font-bold">{t("report")}</h2>
    {!summary.length && <p>{t("empty")}</p>}
    {summary.map((row, i) => <div className="rounded-xl border border-line bg-surface p-4" key={i}>
      <strong>{row.name}</strong>
      <dl className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {attendance.map(k => <div key={k}><dt>{t(k)}</dt><dd className="text-xl font-semibold">{row[k]}</dd></div>)}
      </dl>
    </div>)}
    {!!items.length && <details className="rounded-xl border border-line bg-surface p-4" open={!!student}>
      <summary className="cursor-pointer font-semibold">{t("recent")}</summary>
      <ul>{items.map(r => <li key={r.id} className="border-t border-line py-3">
        <time>{r.day}</time> · {r.name} · <strong>{t(r.status === "posted" ? r.kind : r.status)}</strong>
        {r.note && <p className="break-words">{r.note}</p>}
      </li>)}</ul>
    </details>}
  </section>;
}
