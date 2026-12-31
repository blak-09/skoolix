import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import type { ReactNode } from "react";
import { pickMessages } from "@/i18n/pick";
import { OfflineBanner } from "@/components/ui/feedback";
import { Toaster } from "@/components/ui/toast";

/** Around the real (signed-in) screens: text for the browser, offline banner, toasts. No demo tools. */
export async function LiveProviders({ children }: { children: ReactNode }) {
  const messages = pickMessages(await getMessages(), ["nav", "live", "ui", "states", "status"]);
  return (
    <NextIntlClientProvider messages={messages}>
      <OfflineBanner />
      {children}
      <Toaster />
    </NextIntlClientProvider>
  );
}
