import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { OtpInput } from "@/components/ui/otp-input";
import { Segmented } from "@/components/ui/segmented";
import { Stepper } from "@/components/ui/stepper";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const meta: Meta = { title: "Forms and controls" };
export default meta;
type Story = StoryObj;

export const Fields: Story = {
  render: () => (
    <div className="max-w-md space-y-4">
      <Field label="Student name" hint="As in the school register." required><Input placeholder="e.g. Aarav Gupta" /></Field>
      <Field label="Admission number" error="Please check the number."><Input defaultValue="S-10O1" /></Field>
      <Field label="Class"><Select defaultValue="8 B"><option>8 A</option><option>8 B</option></Select></Field>
      <Field label="Reason"><Textarea placeholder="Short and polite." /></Field>
      <Field label="Disabled"><Input disabled defaultValue="Read only" /></Field>
      <Checkbox label="I accept the privacy notice" description="Version 2026-12-draft-1" />
    </div>
  ),
};

function Controls() {
  const [n, setN] = useState(2);
  const [on, setOn] = useState(true);
  const [seg, setSeg] = useState<"week" | "month">("week");
  const [otp, setOtp] = useState("12");
  return (
    <div className="max-w-md space-y-5">
      <Segmented label="Period" value={seg} onChange={setSeg} options={[{ value: "week", label: "Week" }, { value: "month", label: "Month" }]} />
      <Stepper label="Q3 marks" value={n} onChange={setN} max={3} />
      <Switch checked={on} onChange={setOn} label="Show to parent" description="The parent sees this remark." />
      <OtpInput label="Code" value={otp} onChange={setOtp} />
    </div>
  );
}
export const ControlsAll: Story = { name: "Stepper, switch, segmented, OTP", render: () => <Controls /> };

export const TabsStory: Story = {
  name: "Tabs",
  render: () => (
    <Tabs defaultValue="pending" className="max-w-md">
      <TabsList aria-label="Homework">
        <TabsTrigger value="pending">Pending</TabsTrigger>
        <TabsTrigger value="done">Done</TabsTrigger>
        <TabsTrigger value="checked">Checked</TabsTrigger>
      </TabsList>
      <TabsContent value="pending">Pending homework appears here.</TabsContent>
      <TabsContent value="done">Done homework appears here.</TabsContent>
      <TabsContent value="checked">Checked homework appears here.</TabsContent>
    </Tabs>
  ),
};
