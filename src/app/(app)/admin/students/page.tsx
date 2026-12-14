"use client";

import { FileUp, Search, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { Badge, type Tone } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState, LoadingCard } from "@/components/ui/feedback";
import { Field, Input, Select } from "@/components/ui/field";
import { QueryView } from "@/components/ui/query-view";
import type { AdminStudentRow, Group, LinkState } from "@/lib/api";
import { useAdminStudents } from "@/lib/api/hooks";
import { cn } from "@/lib/cn";

const LINK_TONE: Record<LinkState, Tone> = {
  linked: "success",
  pending: "warning",
  none: "neutral",
};
const PAGE = 40;

/** Admin: all students, with search, class filter and whether a parent has joined. */
export default function AdminStudentsPage() {
  const t = useTranslations("admin.students");
  const q = useAdminStudents();
  return (
    <>
      <PageHeader
        title={t("title")}
        intro={t("intro")}
        action={
          <Link
            href="/admin/students/import"
            className={buttonVariants({ variant: "primary" })}
          >
            <FileUp aria-hidden />
            {t("import")}
          </Link>
        }
      />
      <QueryView
        query={q}
        isEmpty={(d) => d.rows.length === 0}
        empty={{
          title: t("empty"),
          body: t("emptyBody"),
          icon: <Users aria-hidden />,
          action: (
            <Link
              href="/admin/students/import"
              className={buttonVariants({ variant: "primary" })}
            >
              {t("import")}
            </Link>
          ),
        }}
        loading={<LoadingCard lines={10} />}
      >
        {(d) => <Table rows={d.rows} groups={d.groups} />}
      </QueryView>
    </>
  );
}

function Table({ rows, groups }: { rows: AdminStudentRow[]; groups: Group[] }) {
  const t = useTranslations("admin.students");
  const [text, setText] = useState("");
  const [groupId, setGroupId] = useState("all");
  const [link, setLink] = useState<LinkState | "all">("all");
  const [shown, setShown] = useState(PAGE);
  const filtered = useMemo(() => {
    const needle = text.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (groupId === "all" || r.group.id === groupId) &&
        (link === "all" || r.link === link) &&
        (!needle ||
          r.student.name.toLowerCase().includes(needle) ||
          r.student.admissionNo.toLowerCase().includes(needle)),
    );
  }, [rows, text, groupId, link]);
  const reset = () => setShown(PAGE);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_14rem]">
        <Field label={t("search")}>
          <Input
            type="search"
            value={text}
            placeholder={t("searchPlaceholder")}
            onChange={(e) => {
              setText(e.target.value);
              reset();
            }}
          />
        </Field>
        <Field label={t("group")}>
          <Select
            value={groupId}
            onChange={(e) => {
              setGroupId(e.target.value);
              reset();
            }}
          >
            <option value="all">{t("allGroups")}</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <div
        role="group"
        aria-label={t("parentFilter")}
        className="flex flex-wrap gap-2"
      >
        {(["all", "linked", "pending", "none"] as const).map((k) => (
          <Chip
            key={k}
            selected={link === k}
            onClick={() => {
              setLink(k);
              reset();
            }}
          >
            {k === "all" ? t("all") : t(`link.${k}`)}
          </Chip>
        ))}
      </div>
      <p className="text-sm text-muted" aria-live="polite">
        {t("count", { n: filtered.length })}
      </p>
      {filtered.length === 0 ? (
        <EmptyState
          title={t("noMatch")}
          body={t("noMatchBody")}
          icon={<Search aria-hidden />}
        />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[20rem] text-left">
            <caption className="sr-only">{t("caption")}</caption>
            <thead className="border-b border-line bg-cream/60 text-sm text-body">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">
                  {t("name")}
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  {t("group")}
                </th>
                <th
                  scope="col"
                  className="hidden px-4 py-3 font-semibold sm:table-cell"
                >
                  {t("roll")}
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  {t("parent")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.slice(0, shown).map((r) => (
                <tr key={r.student.id}>
                  <th scope="row" className="px-4 py-3 font-normal">
                    <span className="block font-semibold text-ink">
                      {r.student.name}
                    </span>
                    <span className="block text-sm text-muted">
                      {r.student.admissionNo}
                    </span>
                  </th>
                  <td className="px-4 py-3 text-ink">{r.group.name}</td>
                  <td className="hidden px-4 py-3 tabular-nums text-ink sm:table-cell">
                    {r.student.rollNo}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={LINK_TONE[r.link]}>
                      {t(`link.${r.link}`)}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {filtered.length > shown && (
        <button
          type="button"
          className={cn(buttonVariants({ variant: "secondary" }))}
          onClick={() => setShown((n) => n + PAGE)}
        >
          {t("more")}
        </button>
      )}
    </div>
  );
}
