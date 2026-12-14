import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Download, Plus, Send, Trash2 } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Badge, STATUS_STYLE, StatusBadge, type StatusKey } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { ProgressBar, ProgressRing } from "@/components/ui/progress";
import { StatTile } from "@/components/ui/stat-tile";

const meta: Meta = { title: "Basics" };
export default meta;
type Story = StoryObj;

export const Buttons: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Button>Primary</Button>
      <Button variant="cta" icon={<Send aria-hidden />}>Request a demo</Button>
      <Button variant="secondary" icon={<Download aria-hidden />}>Secondary</Button>
      <Button variant="ghost">Ghost</Button>
      <Button variant="danger" icon={<Trash2 aria-hidden />}>Danger</Button>
      <Button variant="link">Link</Button>
      <Button loading>Saving</Button>
      <Button disabled>Disabled</Button>
      <Button size="lg" variant="cta">Large</Button>
      <IconButton label="Add" variant="secondary"><Plus aria-hidden /></IconButton>
    </div>
  ),
};

export const StatusBadges: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      {(Object.keys(STATUS_STYLE) as StatusKey[]).map((s) => <StatusBadge key={s} status={s} />)}
      <Badge tone="brand">Brand</Badge>
    </div>
  ),
};

function ChipDemo() {
  const [v, setV] = useState("all");
  return (
    <div role="group" aria-label="Filter" className="flex gap-2">
      {["all", "pending", "checked"].map((c) => <Chip key={c} selected={v === c} onClick={() => setV(c)}>{c}</Chip>)}
    </div>
  );
}
export const Chips: Story = { render: () => <ChipDemo /> };

export const Cards: Story = {
  render: () => (
    <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
      <Card>
        <CardHeader title="Card title" description="A short description." action={<Button variant="secondary">Action</Button>} />
        <CardBody>Body text inside a card.</CardBody>
      </Card>
      <Card className="flex items-center gap-3 p-4">
        <Avatar name="Aarav Gupta" size="sm" />
        <Avatar name="Meena Verma" />
        <Avatar name="Rakesh Sharma" size="lg" />
      </Card>
    </div>
  ),
};

export const StatTiles: Story = {
  render: () => (
    <div className="grid max-w-3xl grid-cols-2 gap-3 lg:grid-cols-4">
      <StatTile label="Attendance" value={94} suffix="%" hint="2 absent, 1 late" />
      <StatTile label="Copies to review" value={8} tone="warning" />
      <StatTile label="Checked this year" value={124560} tone="success" />
      <StatTile label="Nothing yet" value={0} />
    </div>
  ),
};

export const Progress: Story = {
  render: () => (
    <div className="max-w-md space-y-4">
      <ProgressBar label="Homework done" value={18} max={24} />
      <ProgressBar label="AI cap used" value={86} tone="warning" />
      <ProgressBar label="Empty" value={0} />
      <ProgressRing value={94} label="Attendance" />
    </div>
  ),
};
