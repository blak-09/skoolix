import type { AbstractIntlMessages } from "next-intl";

/**
 * Only the text namespaces a part of the site needs are sent to the browser.
 * Marketing pages send almost none (they render on the server); the app sends its own.
 */
export function pickMessages(messages: AbstractIntlMessages, keys: string[]): AbstractIntlMessages {
  const out: AbstractIntlMessages = {};
  for (const key of keys) {
    const parts = key.split(".");
    let src: AbstractIntlMessages | string | undefined = messages;
    for (const p of parts) src = typeof src === "object" ? src[p] : undefined;
    if (src === undefined) continue;
    let dst = out;
    parts.slice(0, -1).forEach((p) => {
      dst[p] ??= {};
      dst = dst[p] as AbstractIntlMessages;
    });
    dst[parts[parts.length - 1]] = src;
  }
  return out;
}

/** Namespaces the signed-in app uses in the browser. */
export const APP_CLIENT_NAMESPACES = ["app", "ui", "states", "status", "ai", "viewer", "verdict", "handwriting", "subjects", "nav", "notify", "parentHome", "teacherToday", "teacher", "adminHome", "admin", "signIn", "join", "auth", "parent", "demo", "styleguide", "pwa"];
