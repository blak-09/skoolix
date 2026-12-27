"use client";

import { ThumbsUp, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { GroupPicker } from "@/components/teacher/group-picker";
import { RemarkForm } from "@/components/teacher/remark-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { LoadingCard } from "@/components/ui/feedback";
import { Select } from "@/components/ui/field";
import { QueryView } from "@/components/ui/query-view";
import { useMyClasses, useMyStudents, useStudentProfile } from "@/lib/api/hooks";
import { formatDate } from "@/lib/format";

export default function TeacherRemarksPage() {
  const t = useTranslations("teacher.remarks");
  const classes = useMyClasses();
  const students = useMyStudents();
  const [groupId, setGroupId] = useState<string | null>(null);
  const [studentId, setStudentId] = useState<string | null>(null);
  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      <QueryView query={students} empty={{ title: t("empty") }} loading={<LoadingCard lines={8} />}>
        {(rows) => {
          const cs = classes.data ?? [];
          const g = groupId ?? cs[0]?.group.id ?? rows[0].group.id;
          const inGroup = rows.filter((r) => r.group.id === g);
          const sid = studentId && inGroup.some((r) => r.student.id === studentId) ? studentId : inGroup[0]?.student.id;
          const current = inGroup.find((r) => r.student.id === sid);
          return (
            <div className="space-y-4">
              <GroupPicker classes={cs} value={g} onChange={(x) => { setGroupId(x); setStudentId(null); }} />
              <label className="block max-w-md">
                <span className="mb-1 block font-medium text-ink">{t("student")}</span>
                <Select value={sid} onChange={(e) => setStudentId(e.target.value)}>
                  {inGroup.map((r) => (
                    <option key={r.student.id} value={r.student.id}>
                      {r.student.rollNo}. {r.student.name}
                    </option>
                  ))}
                </Select>
              </label>
              {current && (
                <div className="grid gap-5 lg:grid-cols-2">
                  <Card>
                    <CardHeader title={t("for", { name: current.student.name })} />
                    <CardBody>
                      <RemarkForm key={current.student.id} studentId={current.student.id} studentName={current.student.name} />
                    </CardBody>
                  </Card>
                  <Past studentId={current.student.id} name={current.student.name.split(" ")[0]} />
                </div>
              )}
            </div>
          );
        }}
      </QueryView>
    </>
  );
}

function Past({ studentId, name }: { studentId: string; name: string }) {
  const t = useTranslations("teacher.remarks");
  const tp = useTranslations("teacher.profile");
  const q = useStudentProfile(studentId);
  return (
    <Card>
      <CardHeader title={t("past", { name })} />
      <CardBody>
        <QueryView query={q} isEmpty={(p) => p.remarks.length === 0} empty={{ title: tp("noRemarks") }} loading={<LoadingCard lines={4} />}>
          {(p) => (
            <ul className="space-y-3">
              {p.remarks.slice(0, 8).map((r) => (
                <li key={r.id} className="rounded-[var(--radius-md)] border border-line p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {r.type === "positive" ? <Badge tone="success" icon={ThumbsUp}>{tp("positive")}</Badge> : <Badge tone="warning" icon={TriangleAlert}>{tp("attention")}</Badge>}
                    <span className="text-sm text-muted">{formatDate(r.date)}</span>
                    <span className="ml-auto text-sm text-body">{r.visibleToParent ? tp("shown") : tp("hidden")}</span>
                  </div>
                  <p className="mt-2 text-ink">{r.text}</p>
                </li>
              ))}
            </ul>
          )}
        </QueryView>
      </CardBody>
    </Card>
  );
}
