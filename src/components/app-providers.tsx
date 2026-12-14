import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import type { ReactNode } from "react";
import { APP_CLIENT_NAMESPACES, pickMessages } from "@/i18n/pick";
import { Pwa } from "@/components/pwa/pwa";
import { DemoDrawer } from "@/components/demo/demo-drawer";
import { Providers } from "@/components/providers";
import { OfflineBanner } from "@/components/ui/feedback";
import { Toaster } from "@/components/ui/toast";

/**
 * Everything the app screens need around them: data, offline banner, toasts and
 * the demo tools. The marketing pages leave this out to stay light and fast.
 */
export async function AppProviders({ children }: { children: ReactNode }) {
  const messages = pickMessages(await getMessages(), APP_CLIENT_NAMESPACES);
  return (
    <NextIntlClientProvider messages={messages}>
    <Providers>
      <OfflineBanner />
      {children}
      <DemoDrawer />
      <Toaster />
      <Pwa />
    </Providers>
    </NextIntlClientProvider>
  );
}
