import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Hero } from "@/components/marketing/home/hero";
import { LiveDemoSection } from "@/components/marketing/home/live-demo-section";
import { AnswerKey, ForParents, ForTeachers, Handwriting, Problem, TrustedBy, TwoModes } from "@/components/marketing/home/sections-a";
import { Analytics, ClosingCta, Faq, ForAdmins, HowItWorks, Impact, PhoneApp, SchoolsAndCoaching, SecurityCards, Testimonials } from "@/components/marketing/home/sections-b";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("mkt.home");
  return { title: { absolute: t("metaTitle") }, description: t("metaDescription"), alternates: { canonical: "/" }, openGraph: { title: t("metaTitle"), description: t("metaDescription"), url: "/", siteName: "Skoolix AI", type: "website", locale: "en_IN" } };
}

export default function Home() {
  return (
    <>
      <Hero />
      <TrustedBy />
      <Problem />
      <TwoModes />
      <LiveDemoSection />
      <AnswerKey />
      <Handwriting />
      <ForParents />
      <ForTeachers />
      <ForAdmins />
      <SchoolsAndCoaching />
      <Analytics />
      <PhoneApp />
      <HowItWorks />
      <SecurityCards />
      <Impact />
      <Testimonials />
      <Faq />
      <ClosingCta />
    </>
  );
}
