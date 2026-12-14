import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Hero } from "@/components/marketing/home/hero";
import { AnswerKey, ForParents, ForTeachers, Handwriting, Problem, TwoModes } from "@/components/marketing/home/sections-a";
import { ClosingCta, Faq, ForAdmins, HowItWorks, PhoneApp, SchoolsAndCoaching, SecurityCards } from "@/components/marketing/home/sections-b";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("mkt.home");
  return { title: { absolute: t("metaTitle") }, description: t("metaDescription"), alternates: { canonical: "/" }, openGraph: { title: t("metaTitle"), description: t("metaDescription"), url: "/", siteName: "Skoolix AI", type: "website", locale: "en_IN" } };
}

export default function Home() {
  return (
    <>
      <Hero />
      <Problem />
      <TwoModes />
      <AnswerKey />
      <Handwriting />
      <ForParents />
      <ForTeachers />
      <ForAdmins />
      <SchoolsAndCoaching />
      <PhoneApp />
      <HowItWorks />
      <SecurityCards />
      <Faq />
      <ClosingCta />
    </>
  );
}
