"use client";

import { ChevronRight, Link2, Link2Off, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { GroupPicker } from "@/components/teacher/group-picker";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState, LoadingCard } from "@/components/ui/feedback";
import { Input } from "@/components/ui/field";
import { QueryView } from "@/components/ui/query-view";
import { useMyClasses, useMyStudents } from "@/lib/api/hooks";

export default function TeacherStudentsPage() {
  const t = useTranslations("teacher.students");
  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      <Suspense fallback={<LoadingCard lines={8} />}>
        <StudentsList />
      </Suspense>
    </>
  );
}

function StudentsList() {
  const t = useTranslations("teacher.students");
  const classes = useMyClasses();
  const students = useMyStudents();
  const params = useSearchParams();
  const router = useRouter();
  const [query, setQuery] = useState("");
  return (
    <QueryView query={students} empty={{ title: t("empty") }} loading={<LoadingCard lines={8} />}>
      {(rows) => {
        const cs = classes.data ?? [];
        const groupId = cs.some((c) => c.group.id === params.get("group")) ? params.get("group")! : (cs[0]?.group.id ?? rows[0].group.id);
        const needle = query.trim().toLowerCase();
        const shown = rows.filter((r) => r.group.id === groupId && (!needle || r.student.name.toLowerCase().includes(needle) || String(r.student.rollNo) === needle));
        return (
          <div className="space-y-4">
            <GroupPicker classes={cs} value={groupId} onChange={(g) => router.replace(`/teacher/students?group=${g}`, { scroll: false })} />
            <label className="relative block max-w-md">
              <span className="sr-only">{t("search")}</span>
              <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted" />
              <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("search")} className="pl-10" />
            </label>
            {shown.length === 0 ? (
              <EmptyState title={t("noMatch")} />
            ) : (
              <Card as="div">
                <ul className="divide-y divide-line">
                  {shown.map((r) => (
                    <li key={r.student.id}>
                      <Link href={`/teacher/students/${r.student.id}`} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-brand-50">
                        <Avatar name={r.student.name} size="sm" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold text-navy">{r.student.name}</span>
                          <span className="block text-sm text-body">{t("rollAdm", { roll: r.student.rollNo, adm: r.student.admissionNo })}</span>
                        </span>
                        {r.parentLinked ? (
                          <Badge tone="success" icon={Link2}>
                            {t("linked")}
                          </Badge>
                        ) : (
                          <Badge tone="neutral" icon={Link2Off}>
                            {t("notLinked")}
                          </Badge>
                        )}
                        <ChevronRight aria-hidden className="size-5 shrink-0 text-muted" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
        );
      }}
    </QueryView>
  );
}
