"use client";

import { Bell } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { PageHeader } from "@/components/layout/app-shell";
import { NotificationItem } from "@/components/features/notification-item";
import { Chip } from "@/components/ui/chip";
import { EmptyState, LoadingCard } from "@/components/ui/feedback";
import { Card } from "@/components/ui/card";
import { QueryView } from "@/components/ui/query-view";
import { markNotificationsRead } from "@/lib/api";
import { useApiMutation, useChildren, useNotifications } from "@/lib/api/hooks";

/** All updates for all the parent's children, newest first. Opening the screen marks them read. */
export default function ParentAlertsPage() {
  const t = useTranslations("parent.alerts");
  const list = useNotifications();
  const kids = useChildren();
  const [who, setWho] = useState<string>("all");
  const { mutate: markRead } = useApiMutation(markNotificationsRead);
  const done = useRef(false);
  const unread = list.data?.some((n) => !n.read);
  useEffect(() => {
    // Mark read once, a moment after the list is seen (the "new" dots stay visible this time).
    if (!unread || done.current) return;
    const id = setTimeout(() => {
      done.current = true;
      markRead([]);
    }, 2500);
    return () => clearTimeout(id);
  }, [unread, markRead]);

  const names = new Map(kids.data?.map((k) => [k.student.id, k.student.name.split(" ")[0]]) ?? []);
  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      <QueryView query={list} empty={{ title: t("emptyTitle"), body: t("emptyBody"), icon: <Bell aria-hidden /> }} loading={<LoadingCard lines={6} />}>
        {(items) => {
          const shown = items.filter((n) => who === "all" || n.studentId === who);
          return (
            <div className="space-y-4">
              {names.size > 1 && (
                <div role="group" aria-label={t("filter")} className="flex flex-wrap gap-2">
                  <Chip selected={who === "all"} onClick={() => setWho("all")}>
                    {t("everyone")}
                  </Chip>
                  {[...names.entries()].map(([id, name]) => (
                    <Chip key={id} selected={who === id} onClick={() => setWho(id)}>
                      {name}
                    </Chip>
                  ))}
                </div>
              )}
              {shown.length === 0 ? (
                <EmptyState title={t("emptyTitle")} />
              ) : (
                <Card className="px-3 py-2">
                  <ul className="divide-y divide-line">
                    {shown.map((n) => (
                      <li key={n.id}>
                        <NotificationItem n={n} childName={n.studentId ? names.get(n.studentId) : undefined} />
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </div>
          );
        }}
      </QueryView>
    </>
  );
}
