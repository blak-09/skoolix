"use client";

import { Lock, ScrollText, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { AuditRow } from "@/components/admin/audit-row";
import { PageHeader } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState, LoadingCard } from "@/components/ui/feedback";
import { Input } from "@/components/ui/field";
import { QueryView } from "@/components/ui/query-view";
import type { AuditEntry, Role } from "@/lib/api";
import { useAuditLog } from "@/lib/api/hooks";

const PAGE = 30;

/** Admin: read-only list of who did what and when. Nothing on this screen can change it. */
export default function AuditPage() {
  const t = useTranslations("admin.audit");
  const q = useAuditLog();
  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      <p className="mb-5 flex items-center gap-2 text-body">
        <Lock className="size-4 shrink-0 text-brand-700" aria-hidden />
        {t("readOnly")}
      </p>
      <QueryView
        query={q}
        empty={{
          title: t("empty"),
          body: t("emptyBody"),
          icon: <ScrollText aria-hidden />,
        }}
        loading={<LoadingCard lines={10} />}
      >
        {(rows) => <Log rows={rows} />}
      </QueryView>
    </>
  );
}

function Log({ rows }: { rows: AuditEntry[] }) {
  const t = useTranslations("admin.audit");
  const tr = useTranslations("ui.roles");
  const [role, setRole] = useState<Role | "all">("all");
  const [text, setText] = useState("");
  const [shown, setShown] = useState(PAGE);
  const filtered = useMemo(() => {
    const needle = text.trim().toLowerCase();
    return rows.filter(
      (a) =>
        (role === "all" || a.actorRole === role) &&
        (!needle ||
          `${a.actorName} ${a.target} ${a.action}`
            .toLowerCase()
            .includes(needle)),
    );
  }, [rows, role, text]);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div
          role="group"
          aria-label={t("filterRole")}
          className="flex flex-wrap gap-2"
        >
          {(["all", "admin", "teacher", "parent"] as const).map((r) => (
            <Chip
              key={r}
              selected={role === r}
              onClick={() => {
                setRole(r);
                setShown(PAGE);
              }}
            >
              {r === "all" ? t("all") : tr(r)}
            </Chip>
          ))}
        </div>
        <label className="relative w-full sm:ml-auto sm:w-72">
          <span className="sr-only">{t("search")}</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
            aria-hidden
          />
          <Input
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setShown(PAGE);
            }}
            placeholder={t("searchPlaceholder")}
            className="pl-9"
            type="search"
          />
        </label>
      </div>
      <p className="text-sm text-muted" aria-live="polite">
        {t("count", { n: filtered.length })}
      </p>
      {filtered.length === 0 ? (
        <EmptyState title={t("noMatch")} body={t("noMatchBody")} />
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {filtered.slice(0, shown).map((a) => (
              <AuditRow key={a.id} a={a} />
            ))}
          </ul>
        </Card>
      )}
      {filtered.length > shown && (
        <Button variant="secondary" onClick={() => setShown((n) => n + PAGE)}>
          {t("more")}
        </Button>
      )}
    </div>
  );
}
