"use client";

/**
 * Demo controls (the hidden drawer): who is logged in, school or coaching,
 * colour theme, and forced screen states. Saved in the browser only.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { OrgType, Role } from "@/lib/api/types";
import type { ThemeId } from "@/lib/theme/palette";
import { DEMO } from "@/lib/fixtures/ids";

export type ForcedState = "none" | "loading" | "empty" | "error" | "offline";

interface DemoSettings {
  role: Role;
  orgType: OrgType;
  themeId: ThemeId;
  forced: ForcedState;
  /** Parent: which child is selected. */
  childId: string;
  drawerOpen: boolean;
  set: (patch: Partial<Omit<DemoSettings, "set">>) => void;
}

export const useDemo = create<DemoSettings>()(
  persist(
    (set) => ({
      role: "parent",
      orgType: "school",
      themeId: "skoolix",
      forced: "none",
      childId: DEMO.childIds[0],
      drawerOpen: false,
      set: (patch) => set(patch),
    }),
    {
      name: "skoolix-demo-settings",
      version: 1,
      partialize: (s) => ({ role: s.role, orgType: s.orgType, themeId: s.themeId, forced: s.forced, childId: s.childId }),
    },
  ),
);

/** Read the settings outside React (the data layer uses this). */
export const demoSettings = () => useDemo.getState();
