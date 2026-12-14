import type { Locale } from "./request";

/** App text and marketing-site text live in separate files; this joins them. */
export async function loadMessages(locale: Locale) {
  const [app, marketing] = await Promise.all([import(`../../messages/${locale}.json`), import(`../../messages/marketing/${locale}.json`)]);
  return { ...app.default, ...marketing.default };
}
