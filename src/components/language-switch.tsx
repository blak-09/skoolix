import { getLocale, getTranslations } from "next-intl/server";
import { setLocale } from "@/app/actions";

/** Two big buttons: English | हिन्दी. Works with or without JavaScript. */
export async function LanguageSwitch() {
  const locale = await getLocale();
  const t = await getTranslations("common");
  return (
    <form action={setLocale} className="flex items-center gap-1" aria-label={t("language")}>
      {(
        [
          ["en", "English"],
          ["hi", "हिन्दी"],
        ] as const
      ).map(([code, label]) => (
        <button
          key={code}
          type="submit"
          name="locale"
          value={code}
          lang={code}
          aria-pressed={locale === code}
          className={`min-h-11 rounded-lg px-3 text-base font-medium ${
            locale === code ? "bg-navy text-white" : "text-navy hover:bg-cream"
          }`}
        >
          {label}
        </button>
      ))}
    </form>
  );
}
