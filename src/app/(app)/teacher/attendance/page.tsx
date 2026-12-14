"use client";

import { Check, CheckCheck, Clock, Save, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { GroupPicker } from "@/components/teacher/group-picker";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { LoadingCard, SuccessState } from "@/components/ui/feedback";
import { QueryView } from "@/components/ui/query-view";
import { toast } from "@/components/ui/toast";
import { saveAttendance, type AttendanceDay, type AttendanceStatus } from "@/lib/api";
import { today } from "@/lib/api/access";
import { useApiMutation, useAttendanceDay, useMyClasses } from "@/lib/api/hooks";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";

const NEXT: Record<string, AttendanceStatus> = { none: "present", present: "absent", absent: "late", late: "present" };
const STYLE: Record<AttendanceStatus, { icon: typeof Check; cls: string }> = {
  present: { icon: Check, cls: "border-success-border bg-success-bg text-success" },
  absent: { icon: X, cls: "border-danger-border bg-danger-bg text-danger" },
  late: { icon: Clock, cls: "border-warning-border bg-warning-bg text-warning" },
};

export default function TeacherAttendancePage() {
  const t = useTranslations("teacher.att");
  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      <Suspense fallback={<LoadingCard lines={8} />}>
        <AttendanceScreen />
      </Suspense>
    </>
  );
}

function AttendanceScreen() {
  const t = useTranslations("teacher.att");
  const classes = useMyClasses();
  const params = useSearchParams();
  const router = useRouter();
  return (
    <QueryView query={classes} empty={{ title: t("noClasses") }} loading={<LoadingCard lines={8} />}>
      {(cs) => {
        const groupId = cs.some((c) => c.group.id === params.get("group")) ? params.get("group")! : cs[0].group.id;
        return (
          <div className="space-y-4">
            <GroupPicker classes={cs} value={groupId} onChange={(g) => router.replace(`/teacher/attendance?group=${g}`, { scroll: false })} />
            <Day key={groupId} groupId={groupId} />
          </div>
        );
      }}
    </QueryView>
  );
}

function Day({ groupId }: { groupId: string }) {
  const t = useTranslations("teacher.att");
  const date = today();
  const q = useAttendanceDay(groupId, date);
  return (
    <QueryView query={q} empty={{ title: t("noStudents") }} isEmpty={(d) => d.rows.length === 0} loading={<LoadingCard lines={8} />}>
      {(d) => <Sheet key={d.group.id} day={d} />}
    </QueryView>
  );
}

function Sheet({ day }: { day: AttendanceDay }) {
  const t = useTranslations("teacher.att");
  const ts = useTranslations("status");
  const [marks, setMarks] = useState<Record<string, AttendanceStatus | null>>(() => Object.fromEntries(day.rows.map((r) => [r.student.id, r.status])));
  const [result, setResult] = useState<{ absent: number; parentsAlerted: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const save = useApiMutation(saveAttendance);
  const values = Object.values(marks);
  const unmarked = values.filter((v) => v === null).length;
  const count = (s: AttendanceStatus) => values.filter((v) => v === s).length;

  const tap = (id: string) => {
    setResult(null);
    setMarks((m) => ({ ...m, [id]: NEXT[m[id] ?? "none"] }));
  };
  const allPresent = () => setMarks((m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v ?? "present"])));
  const submit = () => {
    if (unmarked > 0) return setError(t("unmarkedError", { n: unmarked }));
    setError(null);
    save.mutate([day.group.id, day.date, marks as Record<string, AttendanceStatus>], {
      onSuccess: (r) => {
        setResult(r);
        toast(t("savedToast"), { tone: "success" });
      },
      onError: () => setError(t("failed")),
    });
  };

  if (result) {
    return (
      <SuccessState
        title={t("savedTitle", { group: day.group.name })}
        body={result.absent ? t("parentsAlerted", { absent: result.absent, n: result.parentsAlerted }) : t("allHere")}
        action={
          <Button variant="secondary" onClick={() => setResult(null)}>
            {t("edit")}
          </Button>
        }
      />
    );
  }

  return (
    <Card>
      <CardBody className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-navy">{t("sheetTitle", { group: day.group.name })}</h2>
            <p className="text-body">
              {formatDate(day.date)} · {t("tapHint")}
            </p>
          </div>
          <Button variant="secondary" icon={<CheckCheck aria-hidden />} onClick={allPresent} disabled={unmarked === 0}>
            {t("allPresent")}
          </Button>
        </div>
        {day.saved && <p className="rounded-[var(--radius-md)] bg-brand-50 p-3 text-body">{t("alreadySaved")}</p>}
        <p className="text-sm text-body" aria-live="polite">
          {t("counts", { present: count("present"), absent: count("absent"), late: count("late"), unmarked })}
        </p>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {day.rows.map(({ student }) => {
            const s = marks[student.id];
            const st = s ? STYLE[s] : null;
            const Icon = st?.icon;
            return (
              <li key={student.id}>
                <button
                  type="button"
                  onClick={() => tap(student.id)}
                  className={cn("flex min-h-14 w-full items-center gap-3 rounded-[var(--radius-md)] border px-4 py-2 text-left transition-colors", st ? st.cls : "border-line-strong bg-surface text-ink hover:bg-cream")}
                >
                  <span className="w-7 shrink-0 text-sm font-semibold tabular-nums">
                    <span className="sr-only">{t("roll")} </span>
                    {student.rollNo}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium text-ink">{student.name}</span>
                  <span className="flex shrink-0 items-center gap-1 text-sm font-semibold">
                    {Icon && <Icon aria-hidden className="size-4" />}
                    {s ? ts(s) : t("notMarked")}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {error && (
          <p role="alert" className="font-medium text-danger">
            {error}
          </p>
        )}
        <div>
          <Button block size="lg" icon={<Save aria-hidden />} loading={save.isPending} onClick={submit}>
            {t("save")}
          </Button>
          <p className="mt-2 text-center text-sm text-muted">{t("saveNote")}</p>
        </div>
      </CardBody>
    </Card>
  );
}
