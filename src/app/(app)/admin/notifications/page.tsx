"use client";

import { BellRing, Moon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { LoadingCard } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/field";
import { QueryView } from "@/components/ui/query-view";
import { Stepper } from "@/components/ui/stepper";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { ApiError, updateAlertSettings, type AlertSettings } from "@/lib/api";
import { useAlertSettings, useApiMutation } from "@/lib/api/hooks";

/** Admin: alert channels, homework not-done rules and quiet hours. */
export default function AlertSettingsPage() {
  const t = useTranslations("admin.alerts");
  const q = useAlertSettings();
  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      <QueryView
        query={q}
        empty={{ title: t("empty") }}
        loading={<LoadingCard lines={10} />}
      >
        {(s) => <Form key={JSON.stringify(s)} initial={s} />}
      </QueryView>
    </>
  );
}

function Form({ initial }: { initial: AlertSettings }) {
  const t = useTranslations("admin.alerts");
  const [s, setS] = useState<AlertSettings>(initial);
  const save = useApiMutation(updateAlertSettings);
  const dirty = JSON.stringify(s) !== JSON.stringify(initial);
  const quietBad = s.quietHours.from === s.quietHours.to;
  const set = <K extends keyof AlertSettings>(k: K, v: AlertSettings[K]) =>
    setS((x) => ({ ...x, [k]: v }));
  const channel = (k: keyof AlertSettings["channels"], v: boolean) =>
    setS((x) => ({ ...x, channels: { ...x.channels, [k]: v } }));

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader
          title={t("channelsTitle")}
          description={t("channelsBody")}
          icon={<BellRing aria-hidden />}
        />
        <CardBody className="space-y-4">
          <Switch
            checked
            disabled
            onChange={() => undefined}
            label={t("ch.inApp")}
            description={t("ch.inAppHint")}
          />
          <ChannelRow
            checked={s.channels.whatsapp}
            onChange={(v) => channel("whatsapp", v)}
            label={t("ch.whatsapp")}
            hint={t("ch.notConnected")}
          />
          <ChannelRow
            checked={s.channels.sms}
            onChange={(v) => channel("sms", v)}
            label={t("ch.sms")}
            hint={t("ch.smsHint")}
          />
          <Switch
            checked={s.channels.email}
            onChange={(v) => channel("email", v)}
            label={t("ch.email")}
            description={t("ch.emailHint")}
          />
          <p className="text-sm text-muted">{t("parentChoice")}</p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title={t("rulesTitle")} description={t("rulesBody")} />
        <CardBody className="grid gap-5 sm:grid-cols-2">
          <Rule label={t("reminder")} hint={t("reminderHint")}>
            <Stepper
              value={s.reminderHoursBefore}
              onChange={(v) => set("reminderHoursBefore", v)}
              min={0}
              max={12}
              step={1}
              label={t("reminder")}
            />
          </Rule>
          <Rule label={t("grace")} hint={t("graceHint")}>
            <Stepper
              value={s.graceMinutes}
              onChange={(v) => set("graceMinutes", v)}
              min={0}
              max={240}
              step={15}
              label={t("grace")}
            />
          </Rule>
          <Rule label={t("cap")} hint={t("capHint")}>
            <Stepper
              value={s.weeklyCapPerChild}
              onChange={(v) => set("weeklyCapPerChild", v)}
              min={1}
              max={7}
              step={1}
              label={t("cap")}
            />
          </Rule>
          <Rule label={t("misses")} hint={t("missesHint")}>
            <Stepper
              value={s.missesBeforeTeacherTold}
              onChange={(v) => set("missesBeforeTeacherTold", v)}
              min={1}
              max={7}
              step={1}
              label={t("misses")}
            />
          </Rule>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title={t("quietTitle")}
          description={t("quietBody")}
          icon={<Moon aria-hidden />}
        />
        <CardBody className="grid max-w-md grid-cols-2 gap-4">
          <Field
            label={t("from")}
            error={quietBad ? t("quietSame") : undefined}
          >
            <Input
              type="time"
              value={s.quietHours.from}
              onChange={(e) =>
                set("quietHours", { ...s.quietHours, from: e.target.value })
              }
            />
          </Field>
          <Field label={t("to")}>
            <Input
              type="time"
              value={s.quietHours.to}
              onChange={(e) =>
                set("quietHours", { ...s.quietHours, to: e.target.value })
              }
            />
          </Field>
        </CardBody>
      </Card>

      <Card className="bg-brand-50">
        <CardHeader title={t("summaryTitle")} level={2} />
        <CardBody>
          <ul className="list-disc space-y-1.5 pl-5 text-ink">
            <li>
              {s.reminderHoursBefore > 0
                ? t("sum.reminder", { h: s.reminderHoursBefore })
                : t("sum.noReminder")}
            </li>
            <li>{t("sum.notDone", { m: s.graceMinutes })}</li>
            <li>
              {t("sum.cap", {
                n: s.weeklyCapPerChild,
                misses: s.missesBeforeTeacherTold,
              })}
            </li>
            <li>
              {t("sum.quiet", { from: s.quietHours.from, to: s.quietHours.to })}
            </li>
          </ul>
        </CardBody>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          size="lg"
          disabled={!dirty || quietBad}
          loading={save.isPending}
          onClick={() =>
            save.mutate([s], {
              onSuccess: () =>
                toast(t("saved"), { tone: "success", body: t("savedBody") }),
              onError: (e) =>
                toast(
                  t(
                    e instanceof ApiError && e.code === "offline"
                      ? "offline"
                      : "failed",
                  ),
                  { tone: "warning" },
                ),
            })
          }
        >
          {t("save")}
        </Button>
        {dirty && (
          <Button variant="ghost" onClick={() => setS(initial)}>
            {t("undo")}
          </Button>
        )}
      </div>
    </div>
  );
}

function Rule({
  label,
  hint,
  children,
}: {
  label: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <p className="font-medium text-ink">{label}</p>
      {children}
      <p className="text-sm text-muted">{hint}</p>
    </div>
  );
}

function ChannelRow({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint: string;
}) {
  const t = useTranslations("admin.alerts");
  return (
    <div className="space-y-1">
      <Switch
        checked={checked}
        onChange={onChange}
        label={label}
        description={hint}
      />
      <Badge tone="warning" className="ml-14">
        {t("ch.later")}
      </Badge>
    </div>
  );
}
