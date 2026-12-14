import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { onlineManager } from "@tanstack/react-query";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { BottomSheet, Modal } from "@/components/ui/dialog";
import { EmptyState, ErrorState, LoadingCard, OfflineBanner, SuccessState } from "@/components/ui/feedback";
import { Toaster, toast } from "@/components/ui/toast";

const meta: Meta = { title: "States and overlays" };
export default meta;
type Story = StoryObj;

export const Loading: Story = { render: () => <LoadingCard className="max-w-md" /> };
export const Empty: Story = { render: () => <EmptyState title="No homework yet" body="When the teacher posts homework, it appears here." action={<Button variant="secondary">Refresh</Button>} /> };
export const ErrorStory: Story = { name: "Error", render: () => <ErrorState onRetry={() => undefined} /> };
export const Success: Story = { render: () => <SuccessState title="Request sent" body="The class teacher will approve it." /> };

function Offline() {
  useEffect(() => {
    onlineManager.setOnline(false);
    return () => onlineManager.setOnline(true);
  }, []);
  return <OfflineBanner />;
}
export const OfflineStory: Story = { name: "Offline banner", render: () => <Offline /> };

export const Dialogs: Story = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      <Modal trigger={<Button variant="secondary">Open modal</Button>} title="Approve this copy?" description="The parent will see the marks and the checked copy." footer={<Button>Approve</Button>} />
      <BottomSheet trigger={<Button variant="secondary">Open bottom sheet</Button>} title="Excuse homework" description="The not-done alert will be cancelled." />
      <Button variant="secondary" onClick={() => toast("Attendance saved", { body: "Parents of 2 absent children were told." })}>Show toast</Button>
      <Toaster />
    </div>
  ),
};
