import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";
import { loadMessages } from "./messages";

export const LOCALES = ["en", "hi"] as const;
export type Locale = (typeof LOCALES)[number];
export const LOCALE_COOKIE = "locale";

/** Language comes from the user's choice (a cookie), English by default. */
export default getRequestConfig(async ({ locale: asked }) => {
  // A page may ask for one language on purpose (the offline page shows both).
  const value = asked ?? (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale: Locale = value === "hi" ? "hi" : "en";
  return {
    locale,
    messages: await loadMessages(locale),
    timeZone: "Asia/Kolkata",
  };
});
