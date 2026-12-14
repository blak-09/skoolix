"use client";

import { CalendarCheck, CalendarClock, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { LoadingCard } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/field";
import { QueryView } from "@/components/ui/query-view";
import { toast } from "@/components/ui/toast";
import { answerMeeting, type TeacherMeeting } from "@/lib/api";
import { useApiMutation, useTeacherMeetings } from "@/lib/api/hooks";
import { formatDate } from "@/lib/format";

export default function TeacherMeetingsPage() {
  const t = useTranslations("teacher.meet");
  const q = useTeacherMeetings();
  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      <QueryView query={q} empty={{ title: t("empty"), body: t("emptyBody"), icon: <CalendarClock aria-hidden /> }} loading={<LoadingCard lines={6} />}>
        {(rows) => (
          <ul className="grid gap-4 lg:grid-cols-2">
            {rows.map((m) => (
              <Meeting key={`${m.id}-${m.status}`} m={m} />
            ))}
          </ul>
        )}
      </QueryView>
    </>
  );
}

function Meeting({ m }: { m: TeacherMeeting }) {
  const t = useTranslations("teacher.meet");
  const [mode, setMode] = useState<"idle" | "accept" | "decline">("idle");
  const [reply, setReply] = useState(m.preferredSlot);
  const [error, setError] = useState<string | null>(null);
  const answer = useApiMutation(answerMeeting);
  const quick = [t("quick.mon"), t("quick.wed"), t("quick.sat")];
  const send = (decision: "confirmed" | "declined") => {
    if (decision === "confirmed" && reply.trim().length < 2) return setError(t("timeError"));
    answer.mutate([m.id, decision, decision === "declined" ? reply : reply], {
      onSuccess: () => toast(decision === "confirmed" ? t("accepted") : t("declined"), { tone: "success" }),
      onError: () => setError(t("failed")),
    });
  };
  return (
    <Card as="li" className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-navy">{t("from", { parent: m.parentName, child: m.studentName, group: m.groupName })}</p>
          <p className="text-sm text-muted">{t("asked", { date: formatDate(m.createdAt) })}</p>
        </div>
        <StatusBadge status={m.status} />
      </div>
      <p className="mt-3 text-ink">{m.reason}</p>
      <p className="mt-1 text-sm text-body">{t("prefers", { slot: m.preferredSlot })}</p>
      {m.reply && <p className="mt-3 rounded-[var(--radius-md)] bg-brand-50 p-3 text-body">{t("yourReply", { text: m.reply })}</p>}
      {m.status === "waiting" && mode === "idle" && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button icon={<CalendarCheck aria-hidden />} onClick={() => setMode("accept")}>
            {t("accept")}
          </Button>
          <Button
            variant="ghost"
            icon={<X aria-hidden />}
            onClick={() => {
              setReply("");
              setMode("decline");
            }}
          >
            {t("decline")}
          </Button>
        </div>
      )}
      {m.status === "waiting" && mode !== "idle" && (
        <div className="mt-4 space-y-3 rounded-[var(--radius-md)] border border-line p-4">
          {mode === "accept" && (
            <div className="flex flex-wrap gap-2">
              {[m.preferredSlot, ...quick].map((s) => (
                <Chip key={s} selected={reply === s} onClick={() => setReply(s)}>
                  {s}
                </Chip>
              ))}
            </div>
          )}
          <Field label={mode === "accept" ? t("timeLabel") : t("declineLabel")} hint={mode === "decline" ? t("declineHint") : undefined} error={error ?? undefined}>
            <Input value={reply} onChange={(e) => setReply(e.target.value)} maxLength={300} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button loading={answer.isPending} onClick={() => send(mode === "accept" ? "confirmed" : "declined")}>
              {mode === "accept" ? t("confirm") : t("sendDecline")}
            </Button>
            <Button variant="ghost" onClick={() => setMode("idle")}>
              {t("cancel")}
            </Button>
          </div>
          <p className="text-sm text-muted">{t("parentTold")}</p>
        </div>
      )}
    </Card>
  );
}
