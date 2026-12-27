"use client";

import { useTranslations } from "next-intl";
import { ParentRequestList } from "@/components/features/parent-requests";
import { PageHeader } from "@/components/layout/app-shell";

/** Class teacher: parents asking to join for a child of their class. */
export default function TeacherRequestsPage() {
  const t = useTranslations("teacher.req");
  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      <ParentRequestList />
    </>
  );
}
