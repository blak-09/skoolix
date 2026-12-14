"use client";

import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { configureApi } from "@/lib/api/client";
import { userIdFor } from "@/lib/api/client";
import { onDbChange } from "@/lib/api/store";
import { useDemo } from "@/lib/demo/settings";

/** Connect the data layer to the demo drawer: who is signed in, and forced states. */
configureApi({
  context: () => {
    const s = useDemo.getState();
    return { orgType: s.orgType, forced: s.forced, viewer: { role: s.role, userId: userIdFor(s.role), studentId: s.childId } };
  },
});

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          // "offlineFirst": read what the phone already has even with no internet, instead of waiting.
          queries: { networkMode: "offlineFirst", staleTime: 30_000, retry: (n, err) => n < 1 && (err as { code?: string }).code === "server", refetchOnWindowFocus: false },
          mutations: { retry: false },
        },
      }),
  );
  const forced = useDemo((s) => s.forced);
  const themeId = useDemo((s) => s.themeId);

  // Pretend to be offline when the drawer says so; otherwise follow the real connection.
  useEffect(() => {
    onlineManager.setOnline(forced === "offline" ? false : typeof navigator === "undefined" ? true : navigator.onLine);
  }, [forced]);

  // School colour theme.
  useEffect(() => {
    document.documentElement.dataset.theme = themeId;
  }, [themeId]);

  useEffect(() => {
    const off = onDbChange(() => void client.invalidateQueries());
    return () => void off();
  }, [client]);

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
