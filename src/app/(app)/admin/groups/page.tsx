"use client";

import { ClipboardList, Plus, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Modal } from "@/components/ui/dialog";
import { LoadingCard } from "@/components/ui/feedback";
import { Field, Input, Select } from "@/components/ui/field";
import { QueryView } from "@/components/ui/query-view";
import { toast } from "@/components/ui/toast";
import {
  ApiError,
  createGroup,
  setClassTeacher,
  type AdminGroupRow,
  type Group,
  type Teacher,
} from "@/lib/api";
import { useAdminGroups, useApiMutation } from "@/lib/api/hooks";

/** Admin: class sections (school) or batches (coaching), with class teacher and subjects. */
export default function AdminGroupsPage() {
  const t = useTranslations("admin.groups");
  const q = useAdminGroups();
  const [adding, setAdding] = useState(false);
  const kind = q.data?.kind ?? "section";
  return (
    <>
      <PageHeader
        title={t(`title.${kind}`)}
        intro={t(`intro.${kind}`)}
        action={
          <Button
            icon={<Plus aria-hidden />}
            onClick={() => setAdding(true)}
            disabled={!q.data}
          >
            {t(`add.${kind}`)}
          </Button>
        }
      />
      <AddDialog open={adding} onOpenChange={setAdding} kind={kind} />
      <QueryView
        query={q}
        isEmpty={(d) => d.rows.length === 0}
        empty={{
          title: t(`empty.${kind}`),
          body: t("emptyBody"),
          icon: <ClipboardList aria-hidden />,
        }}
        loading={<LoadingCard lines={10} />}
      >
        {(d) => (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {d.rows.map((r) => (
              <GroupCard key={r.group.id} r={r} teachers={d.teachers} />
            ))}
          </ul>
        )}
      </QueryView>
    </>
  );
}

function GroupCard({ r, teachers }: { r: AdminGroupRow; teachers: Teacher[] }) {
  const t = useTranslations("admin.groups");
  const ts = useTranslations("subjects");
  const set = useApiMutation(setClassTeacher);
  const kind = r.group.kind;
  return (
    <Card as="li" className="flex flex-col p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-navy">{r.group.name}</h2>
          {r.group.schedule && (
            <p className="text-sm text-body">{r.group.schedule}</p>
          )}
        </div>
        <Badge icon={Users}>{t("students", { n: r.students })}</Badge>
      </div>
      <Field
        label={t(`classTeacher.${kind}`)}
        className="mt-4"
        hint={r.classTeacher ? undefined : t("noClassTeacher")}
      >
        <Select
          value={r.group.classTeacherId ?? ""}
          disabled={set.isPending}
          onChange={(e) =>
            set.mutate([r.group.id, e.target.value || null], {
              onSuccess: () =>
                toast(t("classTeacherSaved", { group: r.group.name }), {
                  tone: "success",
                }),
              onError: () => toast(t("failed"), { tone: "warning" }),
            })
          }
        >
          <option value="">{t("none")}</option>
          {teachers.map((tc) => (
            <option key={tc.id} value={tc.id}>
              {tc.title} {tc.name}
            </option>
          ))}
        </Select>
      </Field>
      <h3 className="mt-4 text-sm font-semibold text-body">{t("subjects")}</h3>
      {r.subjects.length === 0 ? (
        <p className="mt-1 text-body">{t("noSubjects")}</p>
      ) : (
        <ul className="mt-1 space-y-1">
          {r.subjects.map((s) => (
            <li
              key={s.subjectId}
              className="flex justify-between gap-3 text-ink"
            >
              <span>{ts(s.subjectId)}</span>
              <span className="truncate text-body">
                {s.teacher?.name ?? "—"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function AddDialog({
  open,
  onOpenChange,
  kind,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  kind: Group["kind"];
}) {
  const t = useTranslations("admin.groups");
  const [name, setName] = useState("");
  const [level, setLevel] = useState(8);
  const [schedule, setSchedule] = useState("");
  const [error, setError] = useState<string | null>(null);
  const create = useApiMutation(createGroup);
  const close = (v: boolean) => {
    onOpenChange(v);
    if (!v) {
      setName("");
      setSchedule("");
      setError(null);
    }
  };
  const save = () =>
    create.mutate([{ name, classLevel: level, schedule }], {
      onSuccess: (g) => {
        toast(t("added", { name: g.name }), { tone: "success" });
        close(false);
      },
      onError: (e) => {
        const m = e instanceof ApiError ? e.message : "";
        if (m === "duplicate") setError(t("errors.duplicate"));
        else if (m === "name" || m === "level") setError(t(`errors.${kind}`));
        else toast(t("failed"), { tone: "warning" });
      },
    });
  return (
    <Modal
      open={open}
      onOpenChange={close}
      title={t(`add.${kind}`)}
      footer={
        <>
          <Button variant="ghost" onClick={() => close(false)}>
            {t("cancel")}
          </Button>
          <Button loading={create.isPending} onClick={save}>
            {t("save")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label={t("level")}>
          <Select
            value={level}
            onChange={(e) => setLevel(Number(e.target.value))}
          >
            {[6, 7, 8, 9, 10, 11, 12].map((n) => (
              <option key={n} value={n}>
                {t("levelN", { n })}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label={t(`name.${kind}`)}
          hint={t(`nameHint.${kind}`)}
          error={error ?? undefined}
          required
        >
          <Input
            value={name}
            maxLength={60}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
          />
        </Field>
        {kind === "batch" && (
          <Field label={t("schedule")} hint={t("scheduleHint")}>
            <Input
              value={schedule}
              maxLength={80}
              onChange={(e) => setSchedule(e.target.value)}
            />
          </Field>
        )}
      </div>
    </Modal>
  );
}
