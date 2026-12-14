"use client";

import { Save, ThumbsUp, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { addRemark, addSportsEntry, type Remark } from "@/lib/api";
import { today } from "@/lib/api/access";
import { useApiMutation } from "@/lib/api/hooks";

/** Write a remark. "Show to parent" is a deliberate choice, off for "needs attention" by default. */
export function RemarkForm({
  studentId,
  studentName,
  onSaved,
}: {
  studentId: string;
  studentName: string;
  onSaved?: () => void;
}) {
  const t = useTranslations("teacher.remark");
  const [type, setType] = useState<Remark["type"]>("positive");
  const [category, setCategory] = useState<Remark["category"]>("academic");
  const [text, setText] = useState("");
  const [visible, setVisible] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const save = useApiMutation(addRemark);
  const pickType = (v: Remark["type"]) => {
    setType(v);
    setVisible(v === "positive");
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 3) return setError(t("textError"));
    setError(null);
    save.mutate(
      [studentId, { type, category, text, visibleToParent: visible }],
      {
        onSuccess: () => {
          setText("");
          toast(visible ? t("savedShown") : t("savedHidden"), {
            tone: "success",
          });
          onSaved?.();
        },
        onError: () => setError(t("failed")),
      },
    );
  };
  return (
    <form
      onSubmit={submit}
      className="space-y-4"
      aria-label={t("formLabel", { name: studentName })}
    >
      <fieldset>
        <legend className="font-medium text-ink">{t("type")}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          <Chip
            selected={type === "positive"}
            onClick={() => pickType("positive")}
          >
            <ThumbsUp aria-hidden className="size-4" /> {t("positive")}
          </Chip>
          <Chip
            selected={type === "attention"}
            onClick={() => pickType("attention")}
          >
            <TriangleAlert aria-hidden className="size-4" /> {t("attention")}
          </Chip>
        </div>
      </fieldset>
      <fieldset>
        <legend className="font-medium text-ink">{t("category")}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {(["academic", "behaviour"] as const).map((c) => (
            <Chip
              key={c}
              selected={category === c}
              onClick={() => setCategory(c)}
            >
              {t(`cat.${c}`)}
            </Chip>
          ))}
        </div>
      </fieldset>
      <Field label={t("text")} hint={t("textHint")} error={error ?? undefined}>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={300}
          rows={3}
        />
      </Field>
      <Switch
        checked={visible}
        onChange={setVisible}
        label={t("show")}
        description={visible ? t("showOn") : t("showOff")}
      />
      <Button
        type="submit"
        icon={<Save aria-hidden />}
        loading={save.isPending}
      >
        {t("save")}
      </Button>
    </form>
  );
}

/** Add a sports entry. Parents see it under Sports. */
export function SportsForm({
  studentId,
  onSaved,
}: {
  studentId: string;
  onSaved?: () => void;
}) {
  const t = useTranslations("teacher.sports");
  const [event, setEvent] = useState("");
  const [result, setResult] = useState("");
  const [date, setDate] = useState(today());
  const [cert, setCert] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = useApiMutation(addSportsEntry);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (event.trim().length < 2 || !result.trim()) return setError(t("error"));
    setError(null);
    save.mutate([studentId, { event, result, date, hasCertificate: cert }], {
      onSuccess: () => {
        setEvent("");
        setResult("");
        toast(t("saved"), { tone: "success" });
        onSaved?.();
      },
      onError: () => setError(t("failed")),
    });
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("event")}>
          <Input
            value={event}
            onChange={(e) => setEvent(e.target.value)}
            maxLength={80}
            placeholder={t("eventPh")}
          />
        </Field>
        <Field label={t("result")}>
          <Input
            value={result}
            onChange={(e) => setResult(e.target.value)}
            maxLength={60}
            placeholder={t("resultPh")}
          />
        </Field>
        <Field label={t("date")}>
          <Input
            type="date"
            value={date}
            max={today()}
            onChange={(e) => setDate(e.target.value)}
          />
        </Field>
      </div>
      <Switch checked={cert} onChange={setCert} label={t("cert")} />
      {error && (
        <p role="alert" className="font-medium text-danger">
          {error}
        </p>
      )}
      <Button
        type="submit"
        variant="secondary"
        icon={<Save aria-hidden />}
        loading={save.isPending}
      >
        {t("save")}
      </Button>
      <p className="text-sm text-muted">{t("note")}</p>
    </form>
  );
}
