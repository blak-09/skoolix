import type { Preview } from "@storybook/nextjs-vite";
import { NextIntlClientProvider } from "next-intl";
import en from "../messages/en.json";
import hi from "../messages/hi.json";
import "../src/app/globals.css";
import "./fonts.css";

const preview: Preview = {
  globalTypes: {
    locale: {
      description: "Language",
      toolbar: { title: "Language", icon: "globe", items: [{ value: "en", title: "English" }, { value: "hi", title: "हिन्दी" }], dynamicTitle: true },
    },
    theme: {
      description: "School colour",
      toolbar: { title: "Theme", icon: "paintbrush", items: ["skoolix", "navy", "maroon", "forest", "royal"], dynamicTitle: true },
    },
  },
  initialGlobals: { locale: "en", theme: "skoolix" },
  parameters: {
    layout: "padded",
    backgrounds: { disable: true },
    a11y: { test: "error" },
    nextjs: { appDirectory: true },
  },
  decorators: [
    (Story, ctx) => {
      const locale = ctx.globals.locale === "hi" ? "hi" : "en";
      if (typeof document !== "undefined") {
        document.documentElement.dataset.theme = ctx.globals.theme ?? "skoolix";
        document.documentElement.lang = locale;
      }
      return (
        <NextIntlClientProvider locale={locale} messages={locale === "hi" ? hi : en} timeZone="Asia/Kolkata">
          <div className="bg-cream p-4 font-sans text-body">
            <Story />
          </div>
        </NextIntlClientProvider>
      );
    },
  ],
};
export default preview;
