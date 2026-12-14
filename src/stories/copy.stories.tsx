import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { ConfidenceBadge } from "@/components/features/confidence-badge";
import { CopyViewer, QuestionMarksList } from "@/components/features/copy-viewer";
import { HandwritingCard } from "@/components/features/handwriting-card";
import { SheetImage } from "@/components/features/sheet-image";
import { Card } from "@/components/ui/card";
import { createDemoDb } from "@/lib/fixtures/build";

const db = createDemoDb({ today: new Date("2026-12-14T10:00:00+05:30") });
const wrongCount = (c: (typeof db.copies)[number]) => c.ai.questions.filter((q) => q.verdict !== "correct").length;
const copy = db.copies.filter((c) => c.status === "ai_done").sort((a, b) => wrongCount(b) - wrongCount(a))[0];
const name = db.students.find((s) => s.id === copy.studentId)?.name ?? "";

const meta: Meta = { title: "Checked copies" };
export default meta;
type Story = StoryObj;

export const Confidence: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      <ConfidenceBadge value={0.97} />
      <ConfidenceBadge value={0.85} />
      <ConfidenceBadge value={0.84} />
      <ConfidenceBadge value={0.62} />
    </div>
  ),
};

export const Handwriting: Story = {
  render: () => (
    <div className="grid max-w-4xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {(["neat", "cursive", "rough", "equations", "hindi"] as const).map((s) => <HandwritingCard key={s} sample={s} />)}
    </div>
  ),
};

export const Sheet: Story = { render: () => <div className="max-w-sm"><SheetImage page={copy.pages[0]} title={`Answer sheet of ${name}`} /></div> };
export const SheetWithoutMarks: Story = { render: () => <div className="max-w-sm"><SheetImage page={copy.pages[0]} showAnnotations={false} title={`Answer sheet of ${name}`} /></div> };

function Viewer() {
  const [q, setQ] = useState<number | null>(null);
  return (
    <div className="grid max-w-5xl gap-4 lg:grid-cols-[1fr_20rem]">
      <CopyViewer pages={copy.pages} studentName={name} activeQ={q} onSelectQ={setQ} />
      <Card className="self-start">
        <QuestionMarksList results={copy.ai.questions} activeQ={q} onSelectQ={setQ} />
      </Card>
    </div>
  );
}
export const CopyViewerLinked: Story = { name: "Copy viewer with linked marks", render: () => <Viewer /> };
