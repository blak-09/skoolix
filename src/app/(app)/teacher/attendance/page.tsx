"use client";

import { Check, CheckCheck, Clock, Hand, List, Save, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { GroupPicker } from "@/components/teacher/group-picker";
import { SwipeAttendance } from "@/components/teacher/swipe-attendance";
import { Chip } from "@/components/ui/chip";
import { Segmented } from "@/components/ui/segmented";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { LoadingCard, SuccessState } from "@/components/ui/feedback";
import { QueryView } from "@/components/ui/query-view";
import { toast } from "@/components/ui/toast";
import {
  saveAttendance,
  type AttendanceDay,
  type AttendanceStatus,
  type SubjectId,
} from "@/lib/api";
import { today } from "@/lib/api/access";
import {
  useApiMutation,
  useAttendanceDay,
  useMyClasses,
} from "@/lib/api/hooks";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";

type Mode = "swipe" | "list";
const MODE_KEY = "skoolix-attendance-mode";

const NEXT: Record<string, AttendanceStatus> = {
  none: "present",
  present: "absent",
  absent: "late",
  late: "present",
};
const STYLE: Record<AttendanceStatus, { icon: typeof Check; cls: string }> = {
  present: {
    icon: Check,
    cls: "border-success-border bg-success-bg text-success",
  },
  absent: { icon: X, cls: "border-danger-border bg-danger-bg text-danger" },
  late: {
    icon: Clock,
    cls: "border-warning-border bg-warning-bg text-warning",
  },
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
    <QueryView
      query={classes}
      empty={{ title: t("noClasses") }}
      loading={<LoadingCard lines={8} />}
    >
      {(cs) => {
        const groupId = cs.some((c) => c.group.id === params.get("group"))
          ? params.get("group")!
          : cs[0].group.id;
        const mine = cs.find((c) => c.group.id === groupId)!;
        // The class register for a class teacher; otherwise the first subject they teach there.
        const periods: (SubjectId | null)[] = [
          ...(mine.isClassTeacher || mine.group.kind === "batch" ? [null] : []),
          ...(mine.group.kind === "section" ? mine.subjects : []),
        ];
        const asked = params.get("period");
        const period =
          periods.find((p) => (p ?? "day") === asked) ?? periods[0] ?? null;
        const go = (g: string, p?: SubjectId | null) =>
          router.replace(
            `/teacher/attendance?group=${g}${p === undefined ? "" : `&period=${p ?? "day"}`}`,
            { scroll: false },
          );
        return (
          <div className="space-y-4">
            <GroupPicker classes={cs} value={groupId} onChange={(g) => go(g)} />
            {periods.length > 1 && (
              <PeriodPicker
                periods={periods}
                value={period}
                onChange={(p) => go(groupId, p)}
              />
            )}
            <Day
              key={`${groupId}-${period}`}
              groupId={groupId}
              subjectId={period}
            />
          </div>
        );
      }}
    </QueryView>
  );
}

function PeriodPicker({
  periods,
  value,
  onChange,
}: {
  periods: (SubjectId | null)[];
  value: SubjectId | null;
  onChange: (p: SubjectId | null) => void;
}) {
  const t = useTranslations("teacher.att");
  const tsub = useTranslations("subjects");
  return (
    <fieldset>
      <legend className="mb-2 font-medium text-ink">{t("period")}</legend>
      <div className="flex flex-wrap gap-2">
        {periods.map((p) => (
          <Chip
            key={p ?? "day"}
            selected={p === value}
            onClick={() => onChange(p)}
          >
            {p ? tsub(p) : t("register")}
          </Chip>
        ))}
      </div>
    </fieldset>
  );
}

function Day({
  groupId,
  subjectId,
}: {
  groupId: string;
  subjectId: SubjectId | null;
}) {
  const t = useTranslations("teacher.att");
  const date = today();
  const q = useAttendanceDay(groupId, date, subjectId);
  return (
    <QueryView
      query={q}
      empty={{ title: t("noStudents") }}
      isEmpty={(d) => d.rows.length === 0}
      loading={<LoadingCard lines={8} />}
    >
      {(d) => <Sheet key={`${d.group.id}-${d.subjectId}`} day={d} />}
    </QueryView>
  );
}

function Sheet({ day }: { day: AttendanceDay }) {
  const t = useTranslations("teacher.att");
  const ts = useTranslations("status");
  const tsub = useTranslations("subjects");
  const [mode, setModeState] = useState<Mode>(() =>
    localStorage.getItem(MODE_KEY) === "list" ? "list" : "swipe",
  );
  const setMode = (m: Mode) => {
    localStorage.setItem(MODE_KEY, m);
    setModeState(m);
  };
  const title = day.subjectId
    ? t("sheetTitleSubject", {
        group: day.group.name,
        subject: tsub(day.subjectId),
      })
    : t("sheetTitle", { group: day.group.name });
  const [marks, setMarks] = useState<Record<string, AttendanceStatus | null>>(
    () => Object.fromEntries(day.rows.map((r) => [r.student.id, r.status])),
  );
  const [result, setResult] = useState<{
    absent: number;
    parentsAlerted: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const save = useApiMutation(saveAttendance);
  const values = Object.values(marks);
  const unmarked = values.filter((v) => v === null).length;
  const count = (s: AttendanceStatus) => values.filter((v) => v === s).length;

  const tap = (id: string) => {
    setResult(null);
    setMarks((m) => ({ ...m, [id]: NEXT[m[id] ?? "none"] }));
  };
  const allPresent = () =>
    setMarks((m) =>
      Object.fromEntries(
        Object.entries(m).map(([k, v]) => [k, v ?? "present"]),
      ),
    );
  const setOne = (id: string, status: AttendanceStatus | null) => {
    setResult(null);
    setError(null);
    setMarks((m) => ({ ...m, [id]: status }));
  };
  // Swipe while children are still unmarked; then the full list to check and save.
  const swiping = mode === "swipe" && unmarked > 0;
  const submit = () => {
    if (unmarked > 0) return setError(t("unmarkedError", { n: unmarked }));
    setError(null);
    save.mutate(
      [
        day.group.id,
        day.date,
        marks as Record<string, AttendanceStatus>,
        day.subjectId,
      ],
      {
        onSuccess: (r) => {
          setResult(r);
          toast(t("savedToast"), { tone: "success" });
        },
        onError: () => setError(t("failed")),
      },
    );
  };

  if (result) {
    return (
      <SuccessState
        title={t("savedTitle", {
          group: day.subjectId
            ? `${day.group.name} · ${tsub(day.subjectId)}`
            : day.group.name,
        })}
        body={
          result.absent
            ? t("parentsAlerted", {
                absent: result.absent,
                n: result.parentsAlerted,
              })
            : t("allHere")
        }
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
            <h2 className="font-display text-xl font-bold text-navy">
              {title}
            </h2>
            <p className="text-body">
              {formatDate(day.date)} ·{" "}
              {swiping ? t("swipeShort") : t("tapHint")}
            </p>
          </div>
          <Segmented
            label={t("modeLabel")}
            value={mode}
            onChange={setMode}
            options={[
              {
                value: "swipe",
                label: t("modeSwipe"),
                icon: <Hand aria-hidden className="size-4" />,
              },
              {
                value: "list",
                label: t("modeList"),
                icon: <List aria-hidden className="size-4" />,
              },
            ]}
          />
        </div>
        {day.saved && (
          <p className="rounded-[var(--radius-md)] bg-brand-50 p-3 text-body">
            {t("alreadySaved")}
          </p>
        )}
        <p className="text-sm text-body" aria-live="polite">
          {t("counts", {
            present: count("present"),
            absent: count("absent"),
            late: count("late"),
            unmarked,
          })}
        </p>
        {swiping ? (
          <SwipeAttendance
            rows={day.rows}
            marks={marks}
            onMark={(id, s) => setOne(id, s)}
            onUndo={(id) => setOne(id, null)}
            onRestPresent={allPresent}
          />
        ) : (
          <>
            {mode === "swipe" && (
              <p className="rounded-[var(--radius-md)] bg-brand-50 p-3 text-body">
                {t("reviewNote")}
              </p>
            )}
            {mode === "list" && (
              <Button
                variant="secondary"
                icon={<CheckCheck aria-hidden />}
                onClick={allPresent}
                disabled={unmarked === 0}
              >
                {t("allPresent")}
              </Button>
            )}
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
                      className={cn(
                        "flex min-h-14 w-full items-center gap-3 rounded-[var(--radius-md)] border px-4 py-2 text-left transition-colors",
                        st
                          ? st.cls
                          : "border-line-strong bg-surface text-ink hover:bg-cream",
                      )}
                    >
                      <span className="w-7 shrink-0 text-sm font-semibold tabular-nums">
                        <span className="sr-only">{t("roll")} </span>
                        {student.rollNo}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium text-ink">
                        {student.name}
                      </span>
                      <span className="flex shrink-0 items-center gap-1 text-sm font-semibold">
                        {Icon && <Icon aria-hidden className="size-4" />}
                        {s ? ts(s) : t("notMarked")}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        {error && (
          <p role="alert" className="font-medium text-danger">
            {error}
          </p>
        )}
        {!swiping && (
          <div>
            <Button
              block
              size="lg"
              icon={<Save aria-hidden />}
              loading={save.isPending}
              onClick={submit}
            >
              {t("save")}
            </Button>
            <p className="mt-2 text-center text-sm text-muted">
              {day.subjectId ? t("saveNoteSubject") : t("saveNote")}
            </p>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
