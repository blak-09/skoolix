"use client";

import { BookOpenCheck, Download, Plus, Send, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { ConfidenceBadge } from "@/components/features/confidence-badge";
import { CopyViewer, QuestionMarksList } from "@/components/features/copy-viewer";
import { HandwritingCard } from "@/components/features/handwriting-card";
import { Avatar } from "@/components/ui/avatar";
import { Badge, STATUS_STYLE, StatusBadge, type StatusKey } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { BottomSheet, Modal } from "@/components/ui/dialog";
import { EmptyState, ErrorState, LoadingCard, SuccessState } from "@/components/ui/feedback";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { OtpInput } from "@/components/ui/otp-input";
import { ProgressBar, ProgressRing } from "@/components/ui/progress";
import { Segmented } from "@/components/ui/segmented";
import { StatTile } from "@/components/ui/stat-tile";
import { Stepper } from "@/components/ui/stepper";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { createDemoDb } from "@/lib/fixtures/build";
import { NAVY, STOPS, TEAL, THEMES, THEME_IDS, scaleFrom, type Scale } from "@/lib/theme/palette";
import { contrastRatio } from "@/lib/color";
import { useDemo } from "@/lib/demo/settings";

/**
 * Every building block on one page, in every state. Storybook has the same
 * parts one by one; this page is quick to open on a phone.
 */
export default function StyleguidePage() {
  const t = useTranslations("styleguide");
  const { themeId, set } = useDemo();
  const [stepper, setStepper] = useState(2);
  const [sw, setSw] = useState(true);
  const [seg, setSeg] = useState<"week" | "month">("week");
  const [otp, setOtp] = useState("12");
  const [chip, setChip] = useState("all");
  const [activeQ, setActiveQ] = useState<number | null>(3);
  const sample = useMemo(() => {
    const db = createDemoDb({ today: new Date("2026-12-14T10:00:00+05:30") });
    // A copy with a mix of right and wrong answers shows every kind of mark.
    const wrong = (c: (typeof db.copies)[number]) => c.ai.questions.filter((q) => q.verdict !== "correct").length;
    const copy = db.copies.filter((c) => c.status === "ai_done").sort((a, b) => wrong(b) - wrong(a))[0];
    return { ...copy, name: db.students.find((x) => x.id === copy.studentId)?.name ?? "" };
  }, []);

  return (
    <main id="main" className="mx-auto max-w-6xl space-y-12 px-4 py-10 sm:px-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wider text-teal-700">{t("eyebrow")}</p>
        <h1 className="mt-2 text-4xl font-bold">{t("title")}</h1>
        <p className="mt-2 max-w-2xl text-body">{t("intro")}</p>
      </header>

      <Section title={t("colours")}>
        <div role="radiogroup" aria-label={t("theme")} className="mb-5 flex flex-wrap gap-2">
          {THEME_IDS.map((id) => (
            <Chip key={id} selected={themeId === id} onClick={() => set({ themeId: id })} role="radio" aria-checked={themeId === id} aria-pressed={undefined}>
              <span aria-hidden className="size-4 rounded-full" style={{ background: scaleFrom(THEMES[id].base)[600] }} />
              {THEMES[id].label}
            </Chip>
          ))}
        </div>
        <Swatches name="brand" scale={scaleFrom(THEMES[themeId].base)} note={t("brandNote")} />
        <Swatches name="navy" scale={NAVY} />
        <Swatches name="teal" scale={TEAL} />
        <div className="mt-4 flex flex-wrap gap-3 text-sm">
          <span className="rounded-[var(--radius-sm)] border border-success-border bg-success-bg px-3 py-2 font-semibold text-success">success</span>
          <span className="rounded-[var(--radius-sm)] border border-warning-border bg-warning-bg px-3 py-2 font-semibold text-warning">warning</span>
          <span className="rounded-[var(--radius-sm)] border border-danger-border bg-danger-bg px-3 py-2 font-semibold text-danger">danger</span>
          <span className="rounded-[var(--radius-sm)] border border-info-border bg-info-bg px-3 py-2 font-semibold text-info">info</span>
          <span className="rounded-[var(--radius-sm)] bg-orange px-3 py-2 font-semibold text-navy">orange · CTA</span>
        </div>
      </Section>

      <Section title={t("type")}>
        <div className="space-y-3">
          <p className="font-display text-5xl font-bold text-navy">Space Grotesk 48</p>
          <p className="font-display text-2xl font-semibold text-navy">Headings and big numbers: 1,24,560</p>
          <p className="text-base">Inter 16 px body text. Teachers get their time back; parents stay informed.</p>
          <p lang="hi" className="text-base">हिंदी के लिए Noto Sans Devanagari: होमवर्क AI की मदद से चेक हुआ।</p>
          <p className="font-hand text-3xl text-[#1F3A93]">Caveat for handwriting: 2x − 5 = 11, so x = 8</p>
        </div>
      </Section>

      <Section title={t("buttons")}>
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="cta" icon={<Send aria-hidden />}>
            Request a demo
          </Button>
          <Button variant="secondary" icon={<Download aria-hidden />}>
            Secondary
          </Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger" icon={<Trash2 aria-hidden />}>
            Danger
          </Button>
          <Button loading>Saving</Button>
          <Button disabled>Disabled</Button>
          <Button variant="link">Link</Button>
          <IconButton label="Add" variant="secondary">
            <Plus aria-hidden />
          </IconButton>
          <Button size="lg" variant="cta">
            Large
          </Button>
        </div>
      </Section>

      <Section title={t("badges")}>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(STATUS_STYLE) as StatusKey[]).map((s) => (
            <StatusBadge key={s} status={s} />
          ))}
          <ConfidenceBadge value={0.94} />
          <ConfidenceBadge value={0.71} />
          <Badge tone="brand" icon={BookOpenCheck}>
            Brand
          </Badge>
        </div>
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter">
          {["all", "pending", "checked"].map((c) => (
            <Chip key={c} selected={chip === c} onClick={() => setChip(c)}>
              {c}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title={t("cards")}>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatTile label="Attendance" value={94} suffix="%" hint="2 absent, 1 late" />
          <StatTile label="Copies checked" value={124560} tone="success" />
          <Card className="flex items-center gap-3 p-4">
            <Avatar name="Aarav Gupta" />
            <Avatar name="Diya Singh" size="sm" />
            <Avatar name="Meena Verma" size="lg" />
          </Card>
          <Card className="grid place-items-center p-4">
            <ProgressRing value={94} label="Attendance" />
          </Card>
        </div>
        <Card className="mt-4">
          <CardHeader title="Card with header" description="A short description." action={<Button variant="secondary">Action</Button>} />
          <CardBody className="space-y-4">
            <ProgressBar label="Homework done" value={18} max={24} />
            <ProgressBar label="AI cap used" value={86} tone="warning" />
          </CardBody>
        </Card>
      </Section>

      <Section title={t("controls")}>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-4">
            <Segmented label="Period" value={seg} onChange={setSeg} options={[{ value: "week", label: "Week" }, { value: "month", label: "Month" }]} />
            <Stepper label="Q3 marks" value={stepper} onChange={setStepper} max={3} />
            <Switch checked={sw} onChange={setSw} label="Show to parent" description="The parent sees this remark." />
            <Checkbox label="I accept the privacy notice" description="Version 2026-12-draft-1" />
            <OtpInput label="Code" value={otp} onChange={setOtp} />
          </div>
          <div className="space-y-4">
            <Field label="Student name" hint="As in the school register." required>
              <Input placeholder="e.g. Aarav Gupta" />
            </Field>
            <Field label="Admission number" error="Please check the number.">
              <Input defaultValue="S-10O1" />
            </Field>
            <Field label="Class">
              <Select defaultValue="8 B">
                <option>8 A</option>
                <option>8 B</option>
              </Select>
            </Field>
            <Field label="Reason">
              <Textarea placeholder="Short and polite." />
            </Field>
          </div>
        </div>
        <Tabs defaultValue="pending" className="mt-6">
          <TabsList aria-label="Homework">
            <TabsTrigger value="pending">Pending</TabsTrigger>
            <TabsTrigger value="done">Done</TabsTrigger>
            <TabsTrigger value="checked">Checked</TabsTrigger>
          </TabsList>
          <TabsContent value="pending">Pending homework appears here.</TabsContent>
          <TabsContent value="done">Done homework appears here.</TabsContent>
          <TabsContent value="checked">Checked homework appears here.</TabsContent>
        </Tabs>
      </Section>

      <Section title={t("overlays")}>
        <div className="flex flex-wrap gap-3">
          <Modal trigger={<Button variant="secondary">Open modal</Button>} title="Approve this copy?" description="The parent will see the marks and the checked copy." footer={<Button>Approve</Button>} />
          <BottomSheet trigger={<Button variant="secondary">Open bottom sheet</Button>} title="Excuse homework" description="The not-done alert will be cancelled.">
            <Field label="Reason">
              <Input placeholder="Unwell" />
            </Field>
          </BottomSheet>
          <Button variant="secondary" onClick={() => toast("Attendance saved", { body: "Parents of 2 absent children were told." })}>
            Show toast
          </Button>
        </div>
      </Section>

      <Section title={t("states")}>
        <div className="grid gap-4 md:grid-cols-2">
          <LoadingCard />
          <EmptyState title="No homework yet" body="When the teacher posts homework, it appears here." action={<Button variant="secondary">Refresh</Button>} />
          <ErrorState onRetry={() => toast("Retrying…", { tone: "info" })} />
          <Card>
            <SuccessState title="Request sent" body="The class teacher will approve it." />
          </Card>
        </div>
      </Section>

      <Section title={t("handwriting")}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(["neat", "cursive", "rough", "equations", "hindi"] as const).map((s) => (
            <HandwritingCard key={s} sample={s} />
          ))}
        </div>
      </Section>

      <Section title={t("viewer")}>
        <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
          <CopyViewer pages={sample.pages} studentName={sample.name} activeQ={activeQ} onSelectQ={setActiveQ} />
          <Card className="self-start">
            <CardHeader title="Marks per question" description={`AI total ${sample.ai.total}/${sample.ai.max}`} action={<ConfidenceBadge value={sample.ai.confidence} />} />
            <div className="mt-3">
              <QuestionMarksList results={sample.ai.questions} activeQ={activeQ} onSelectQ={setActiveQ} />
            </div>
          </Card>
        </div>
      </Section>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-4 border-b border-line pb-2 text-2xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Swatches({ name, scale, note }: { name: string; scale: Scale; note?: string }) {
  return (
    <div className="mb-3">
      <p className="mb-1 text-sm font-semibold text-navy">
        {name} {note && <span className="font-normal text-muted">· {note}</span>}
      </p>
      <div className="grid grid-cols-5 gap-1 sm:grid-cols-10">
        {STOPS.map((s) => (
          <div key={s} className="text-xs font-semibold text-ink">
            <div aria-hidden className="h-10 rounded-[var(--radius-sm)] ring-1 ring-black/5" style={{ background: scale[s] }} />
            <span className="mt-0.5 block">
              {s} <span className="font-normal text-muted">{contrastRatio(scale[s], "#FFFFFF").toFixed(1)}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
