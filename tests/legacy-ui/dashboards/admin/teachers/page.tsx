"use client";

import { Plus, UserPlus, UsersRound, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Modal } from "@/components/ui/dialog";
import { LoadingCard } from "@/components/ui/feedback";
import { Field, Input, Select } from "@/components/ui/field";
import { QueryView } from "@/components/ui/query-view";
import { toast } from "@/components/ui/toast";
import {
  ApiError,
  assignTeacher,
  inviteTeacher,
  unassignTeacher,
  type AdminTeacherRow,
  type AdminTeachers,
  type SubjectId,
  type Teacher,
} from "@/lib/api";
import { useAdminTeachers, useApiMutation } from "@/lib/api/hooks";

/** Admin: teachers, the classes and subjects they teach, and inviting new ones. */
export default function AdminTeachersPage() {
  const t = useTranslations("admin.teachers");
  const q = useAdminTeachers();
  const [inviting, setInviting] = useState(false);
  return (
    <>
      <PageHeader
        title={t("title")}
        intro={t("intro")}
        action={
          <Button
            icon={<UserPlus aria-hidden />}
            onClick={() => setInviting(true)}
          >
            {t("invite")}
          </Button>
        }
      />
      <InviteDialog open={inviting} onOpenChange={setInviting} />
      <QueryView
        query={q}
        isEmpty={(d) => d.rows.length === 0}
        empty={{
          title: t("empty"),
          body: t("emptyBody"),
          icon: <UsersRound aria-hidden />,
        }}
        loading={<LoadingCard lines={10} />}
      >
        {(d) => (
          <ul className="grid gap-4 lg:grid-cols-2">
            {d.rows.map((r) => (
              <TeacherCard key={r.teacher.id} r={r} all={d} />
            ))}
          </ul>
        )}
      </QueryView>
    </>
  );
}

function TeacherCard({ r, all }: { r: AdminTeacherRow; all: AdminTeachers }) {
  const t = useTranslations("admin.teachers");
  const ts = useTranslations("subjects");
  const [assigning, setAssigning] = useState(false);
  const remove = useApiMutation(unassignTeacher);
  return (
    <Card as="li" className="p-5">
      <div className="flex items-start gap-3">
        <Avatar name={r.teacher.name} />
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-navy">
            {r.teacher.title} {r.teacher.name}
          </h2>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {r.teacher.status === "invited" && (
              <Badge tone="warning">{t("invited")}</Badge>
            )}
            {r.classTeacherOf.map((g) => (
              <Badge key={g.id} tone="brand">
                {t("classTeacherOf", { group: g.name })}
              </Badge>
            ))}
          </div>
        </div>
      </div>
      <h3 className="mt-4 text-sm font-semibold text-body">{t("teaches")}</h3>
      {r.teaches.length === 0 ? (
        <p className="mt-1 text-body">{t("nothingYet")}</p>
      ) : (
        <ul className="mt-2 flex flex-wrap gap-2">
          {r.teaches.map((a) => (
            <li
              key={`${a.group.id}-${a.subjectId}`}
              className="inline-flex items-center rounded-full border border-line-strong bg-cream pl-3 text-sm text-ink"
            >
              {a.group.name} · {ts(a.subjectId)}
              <IconButton
                label={t("remove", {
                  group: a.group.name,
                  subject: ts(a.subjectId),
                })}
                variant="ghost"
                size="compact"
                className="min-w-11 rounded-full"
                disabled={remove.isPending}
                onClick={() =>
                  remove.mutate([r.teacher.id, a.group.id, a.subjectId], {
                    onSuccess: () =>
                      toast(
                        t("removed", {
                          group: a.group.name,
                          subject: ts(a.subjectId),
                        }),
                        { tone: "success" },
                      ),
                    onError: () => toast(t("failed"), { tone: "warning" }),
                  })
                }
              >
                <X aria-hidden />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
      <Button
        variant="secondary"
        size="compact"
        className="mt-4"
        icon={<Plus aria-hidden />}
        onClick={() => setAssigning(true)}
      >
        {t("assign")}
      </Button>
      <AssignDialog
        open={assigning}
        onOpenChange={setAssigning}
        teacher={r.teacher}
        all={all}
      />
    </Card>
  );
}

function AssignDialog({
  open,
  onOpenChange,
  teacher,
  all,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  teacher: Teacher;
  all: AdminTeachers;
}) {
  const t = useTranslations("admin.teachers");
  const ts = useTranslations("subjects");
  const [groupId, setGroupId] = useState(all.groups[0]?.id ?? "");
  const [subjectId, setSubjectId] = useState<SubjectId>(
    all.subjects[0] ?? "maths",
  );
  const assign = useApiMutation(assignTeacher);
  const group = all.groups.find((g) => g.id === groupId);
  const current = all.rows.find((row) =>
    row.teaches.some(
      (a) => a.group.id === groupId && a.subjectId === subjectId,
    ),
  );
  const already = current?.teacher.id === teacher.id;
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t("assignTitle", { name: teacher.name })}
      description={t("assignBody")}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button
            disabled={!group || already}
            loading={assign.isPending}
            onClick={() =>
              assign.mutate([teacher.id, groupId, subjectId], {
                onSuccess: () => {
                  toast(
                    t("assigned", {
                      name: teacher.name,
                      group: group!.name,
                      subject: ts(subjectId),
                    }),
                    { tone: "success" },
                  );
                  onOpenChange(false);
                },
                onError: () => toast(t("failed"), { tone: "warning" }),
              })
            }
          >
            {t("assignSave")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label={t("group")}>
          <Select value={groupId} onChange={(e) => setGroupId(e.target.value)}>
            {all.groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("subject")}>
          <Select
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value as SubjectId)}
          >
            {all.subjects.map((s) => (
              <option key={s} value={s}>
                {ts(s)}
              </option>
            ))}
          </Select>
        </Field>
        {current && (
          <p
            role="status"
            className="rounded-[var(--radius-md)] bg-warning-bg p-3 text-ink"
          >
            {already
              ? t("alreadyTeaches")
              : t("replaces", { name: current.teacher.name })}
          </p>
        )}
      </div>
    </Modal>
  );
}

function InviteDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const t = useTranslations("admin.teachers");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [title, setTitle] = useState<Teacher["title"]>("Ms");
  const [error, setError] = useState<"name" | "phone" | "duplicate" | null>(
    null,
  );
  const invite = useApiMutation(inviteTeacher);
  const close = (v: boolean) => {
    onOpenChange(v);
    if (!v) {
      setName("");
      setPhone("");
      setError(null);
    }
  };
  const send = () =>
    invite.mutate([name, phone, title], {
      onSuccess: (tc) => {
        toast(t("invitedToast", { name: tc.name }), {
          tone: "success",
          body: t("invitedToastBody"),
        });
        close(false);
      },
      onError: (e) => {
        const m = e instanceof ApiError ? e.message : "";
        if (m === "name" || m === "phone" || m === "duplicate") setError(m);
        else toast(t("failed"), { tone: "warning" });
      },
    });
  return (
    <Modal
      open={open}
      onOpenChange={close}
      title={t("inviteTitle")}
      description={t("inviteBody")}
      footer={
        <>
          <Button variant="ghost" onClick={() => close(false)}>
            {t("cancel")}
          </Button>
          <Button loading={invite.isPending} onClick={send}>
            {t("inviteSend")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-[6rem_1fr] gap-3">
          <Field label={t("titleLabel")}>
            <Select
              value={title}
              onChange={(e) => setTitle(e.target.value as Teacher["title"])}
            >
              <option value="Ms">Ms</option>
              <option value="Mr">Mr</option>
              <option value="Dr">Dr</option>
            </Select>
          </Field>
          <Field
            label={t("name")}
            error={error === "name" ? t("errors.name") : undefined}
            required
          >
            <Input
              value={name}
              maxLength={80}
              autoComplete="off"
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
            />
          </Field>
        </div>
        <Field
          label={t("phone")}
          hint={t("phoneHint")}
          error={
            error === "phone"
              ? t("errors.phone")
              : error === "duplicate"
                ? t("errors.duplicate")
                : undefined
          }
          required
        >
          <Input
            value={phone}
            inputMode="tel"
            autoComplete="off"
            maxLength={16}
            onChange={(e) => {
              setPhone(e.target.value);
              setError(null);
            }}
          />
        </Field>
      </div>
    </Modal>
  );
}
