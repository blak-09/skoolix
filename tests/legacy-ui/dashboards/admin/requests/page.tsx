"use client";

import { useTranslations } from "next-intl";
import { ParentRequestList } from "@/components/features/parent-requests";
import { PageHeader } from "@/components/layout/app-shell";

/** Admin: every parent request in the organisation, with the admission-number check. */
export default function AdminRequestsPage() {
  const t = useTranslations("admin.requests");
  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      <ParentRequestList />
    </>
  );
}
