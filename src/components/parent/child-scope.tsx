"use client";

import { UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Chip } from "@/components/ui/chip";
import { QueryView } from "@/components/ui/query-view";
import type { ChildSummary } from "@/lib/api";
import { useChildren } from "@/lib/api/hooks";
import { useDemo } from "@/lib/demo/settings";

/**
 * Every parent screen is about one child. This loads the parent's approved
 * children, shows a switcher when there are several, and hands the chosen one down.
 */
export function ChildScope({ children }: { children: (child: ChildSummary) => ReactNode }) {
  const t = useTranslations("parentHome");
  const kids = useChildren();
  const { childId, set } = useDemo();
  return (
    <QueryView query={kids} empty={{ title: t("noChildTitle"), body: t("noChildBody"), icon: <UserRound aria-hidden /> }}>
      {(list) => {
        const current = list.find((k) => k.student.id === childId) ?? list[0];
        return (
          <div className="space-y-5">
            {list.length > 1 && (
              <div role="group" aria-label={t("switchChild")} className="flex flex-wrap gap-2">
                {list.map((k) => (
                  <Chip key={k.student.id} selected={k.student.id === current.student.id} onClick={() => set({ childId: k.student.id })}>
                    {k.student.name.split(" ")[0]}
                  </Chip>
                ))}
              </div>
            )}
            {children(current)}
          </div>
        );
      }}
    </QueryView>
  );
}

export const firstName = (name: string) => name.split(" ")[0];
