"use client";

import { useQueryClient } from "@tanstack/react-query";
import { FlaskConical, RotateCcw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { setLocale } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { BottomSheet } from "@/components/ui/dialog";
import { Segmented } from "@/components/ui/segmented";
import { toast } from "@/components/ui/toast";
import { resetDb } from "@/lib/api/store";
import type { OrgType, Role } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { useDemo, type ForcedState } from "@/lib/demo/settings";
import { THEMES, THEME_IDS, scaleFrom } from "@/lib/theme/palette";

/**
 * The hidden demo tools. Open with the ` key (left of 1) or the small "Demo" tab
 * in the corner. Lets the founder switch role, language, school or coaching,
 * colour theme, force a screen state, and reset the sample data.
 */
export function DemoDrawer() {
  const t = useTranslations("demo");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const qc = useQueryClient();
  const { drawerOpen, role, orgType, themeId, forced, set } = useDemo();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [contenteditable=true]")) return;
      if (e.key === "`" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        useDemo.getState().set({ drawerOpen: !useDemo.getState().drawerOpen });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const switchRole = (r: Role) => {
    set({ role: r });
    if (pathname.startsWith("/parent") || pathname.startsWith("/teacher") || pathname.startsWith("/admin")) router.push(`/${r}`);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => set({ drawerOpen: true })}
        className="print:hidden fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-0 z-40 inline-flex min-h-11 items-center gap-1.5 rounded-l-full bg-navy/85 py-1 pl-3 pr-2 text-xs font-semibold text-white shadow-raised backdrop-blur hover:bg-navy md:bottom-4"
        aria-label={t("open")}
      >
        <FlaskConical className="size-4" aria-hidden />
        {t("tab")}
      </button>

      <BottomSheet open={drawerOpen} onOpenChange={(o) => set({ drawerOpen: o })} title={t("title")} description={t("intro")}>
        <div className="space-y-5">
          <Row label={t("role")}>
            <Segmented<Role>
              label={t("role")}
              value={role}
              onChange={switchRole}
              options={[
                { value: "parent", label: t("roles.parent") },
                { value: "teacher", label: t("roles.teacher") },
                { value: "admin", label: t("roles.admin") },
              ]}
            />
          </Row>
          <Row label={t("language")}>
            <Segmented
              label={t("language")}
              value={locale}
              onChange={async (l) => {
                await setLocale(l);
                router.refresh();
              }}
              options={[
                { value: "en", label: "English" },
                { value: "hi", label: "हिन्दी" },
              ]}
            />
          </Row>
          <Row label={t("orgType")}>
            <Segmented<OrgType>
              label={t("orgType")}
              value={orgType}
              onChange={(v) => {
                set({ orgType: v });
                void qc.invalidateQueries();
              }}
              options={[
                { value: "school", label: t("school") },
                { value: "coaching", label: t("coaching") },
              ]}
            />
          </Row>
          <Row label={t("theme")}>
            <div role="radiogroup" aria-label={t("theme")} className="flex flex-wrap gap-2">
              {THEME_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={themeId === id}
                  onClick={() => set({ themeId: id })}
                  className={cn("inline-flex min-h-11 items-center gap-2 rounded-full border px-3 text-sm font-semibold", themeId === id ? "border-navy bg-navy-50 text-navy" : "border-line-strong bg-surface text-ink")}
                >
                  <span aria-hidden className="size-5 rounded-full ring-1 ring-black/10" style={{ background: scaleFrom(THEMES[id].base)[600] }} />
                  {t(`themes.${id}`)}
                </button>
              ))}
            </div>
          </Row>
          <Row label={t("forced")} hint={t("forcedHint")}>
            <Segmented<ForcedState>
              label={t("forced")}
              value={forced}
              onChange={(v) => set({ forced: v })}
              className="flex-wrap"
              options={(["none", "loading", "empty", "error", "offline"] as const).map((v) => ({ value: v, label: t(`states.${v}`) }))}
            />
          </Row>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="text-sm text-muted">{t("sampleNote")}</p>
            <Button
              variant="secondary"
              icon={<RotateCcw aria-hidden />}
              onClick={async () => {
                await resetDb(orgType);
                await qc.resetQueries();
                toast(t("resetDone"));
              }}
            >
              {t("reset")}
            </Button>
          </div>
        </div>
      </BottomSheet>
    </>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <div>
        <p className="font-semibold text-navy">{label}</p>
        {hint && <p className="text-sm text-muted">{hint}</p>}
      </div>
      {children}
    </div>
  );
}
