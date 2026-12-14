"use client";

import { Download, ShieldCheck, ShieldOff } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setLocale } from "@/app/actions";
import { PageHeader } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Modal } from "@/components/ui/dialog";
import { LoadingCard } from "@/components/ui/feedback";
import { QueryView } from "@/components/ui/query-view";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { createDataRequest, updateAlertChannels, type ParentSettings } from "@/lib/api";
import { useApiMutation, useParentSettings } from "@/lib/api/hooks";
import type { AlertChannels } from "@/lib/api/types";
import { formatDate } from "@/lib/format";

const CHANNELS = ["inApp", "whatsapp", "sms", "email"] as const;

export default function ParentSettingsPage() {
  const t = useTranslations("parent.settings");
  const q = useParentSettings();
  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      <div className="grid gap-5 lg:grid-cols-2">
        <LanguageCard />
        <QueryView query={q} empty={{ title: t("title") }} loading={<LoadingCard lines={5} />}>
          {(s) => (
            <>
              <ChannelsCard s={s} />
              <DataCard s={s} />
            </>
          )}
        </QueryView>
      </div>
    </>
  );
}

function LanguageCard() {
  const t = useTranslations("parent.settings");
  const locale = useLocale() as "en" | "hi";
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Card>
      <CardHeader title={t("language")} description={t("languageHint")} />
      <CardBody aria-busy={pending}>
        <Segmented<"en" | "hi">
          label={t("language")}
          value={locale}
          onChange={(v) =>
            start(async () => {
              await setLocale(v);
              router.refresh();
            })
          }
          options={[
            { value: "en", label: <span lang="en">English</span> },
            { value: "hi", label: <span lang="hi">हिन्दी</span> },
          ]}
        />
      </CardBody>
    </Card>
  );
}

function ChannelsCard({ s }: { s: ParentSettings }) {
  const t = useTranslations("parent.settings");
  const [channels, setChannels] = useState<AlertChannels>(s.channels);
  const save = useApiMutation(updateAlertChannels);
  const toggle = (k: keyof AlertChannels, v: boolean) => {
    const before = channels;
    const next = { ...channels, [k]: v };
    setChannels(next);
    save.mutate([next], {
      onSuccess: () => toast(t("saved"), { tone: "success" }),
      onError: () => {
        setChannels(before);
        toast(t("saveFailed"), { tone: "warning" });
      },
    });
  };
  return (
    <Card>
      <CardHeader title={t("channels")} description={t("channelsHint")} />
      <CardBody className="divide-y divide-line">
        {CHANNELS.map((k) => (
          <Switch key={k} checked={channels[k]} disabled={k === "inApp"} onChange={(v) => toggle(k, v)} label={t(`channel.${k}`)} description={t(`channelHint.${k}`)} className="py-2" />
        ))}
        <p className="pt-3 text-sm text-muted">{t("quiet")}</p>
      </CardBody>
    </Card>
  );
}

function DataCard({ s }: { s: ParentSettings }) {
  const t = useTranslations("parent.settings");
  const request = useApiMutation(createDataRequest);
  const [confirm, setConfirm] = useState(false);
  const notice = [...s.consents].reverse().find((c) => c.scope === "privacy_notice");
  const exportReq = s.requests.find((r) => r.kind === "export");
  const withdrawReq = s.requests.find((r) => r.kind === "withdraw_consent");
  return (
    <Card className="lg:col-span-2">
      <CardHeader title={t("data")} icon={<ShieldCheck aria-hidden />} />
      <CardBody className="space-y-5">
        {notice && (
          <p className="text-body">
            {notice.accepted ? t("consentGiven", { date: formatDate(notice.at), version: notice.noticeVersion }) : t("consentWithdrawn", { date: formatDate(notice.at) })}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-[var(--radius-md)] border border-line p-4">
            <h3 className="font-semibold text-navy">{t("exportTitle")}</h3>
            <p className="mt-1 text-sm text-body">{t("exportBody")}</p>
            {exportReq ? (
              <p className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <Badge tone="info">{t(`status.${exportReq.status}`)}</Badge> {t("requestedOn", { date: formatDate(exportReq.requestedAt) })}
              </p>
            ) : (
              <Button
                className="mt-3"
                variant="secondary"
                icon={<Download aria-hidden />}
                loading={request.isPending && request.variables?.[0] === "export"}
                onClick={() => request.mutate(["export"], { onSuccess: () => toast(t("exportSent"), { tone: "success" }), onError: () => toast(t("saveFailed"), { tone: "warning" }) })}
              >
                {t("exportButton")}
              </Button>
            )}
          </div>
          <div className="rounded-[var(--radius-md)] border border-line p-4">
            <h3 className="font-semibold text-navy">{t("withdrawTitle")}</h3>
            <p className="mt-1 text-sm text-body">{t("withdrawBody")}</p>
            {withdrawReq ? (
              <p className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <Badge tone="warning">{t(`status.${withdrawReq.status}`)}</Badge> {t("requestedOn", { date: formatDate(withdrawReq.requestedAt) })}
              </p>
            ) : (
              <Modal
                open={confirm}
                onOpenChange={setConfirm}
                trigger={
                  <Button className="mt-3" variant="ghost" icon={<ShieldOff aria-hidden />}>
                    {t("withdrawButton")}
                  </Button>
                }
                title={t("withdrawConfirmTitle")}
                description={t("withdrawConfirmBody")}
                footer={
                  <>
                    <Button variant="secondary" onClick={() => setConfirm(false)}>
                      {t("keep")}
                    </Button>
                    <Button
                      variant="danger"
                      loading={request.isPending}
                      onClick={() =>
                        request.mutate(["withdraw_consent"], {
                          onSuccess: () => {
                            setConfirm(false);
                            toast(t("withdrawSent"), { tone: "success" });
                          },
                          onError: () => toast(t("saveFailed"), { tone: "warning" }),
                        })
                      }
                    >
                      {t("withdrawConfirm")}
                    </Button>
                  </>
                }
              />
            )}
          </div>
        </div>
        <p className="text-sm text-muted">{t("lawyerNote")}</p>
      </CardBody>
    </Card>
  );
}
