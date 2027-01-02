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
      <section className="mx-auto grid max-w-6xl gap-5 px-5 pb-12 text-s-text md:grid-cols-2">
        <div className="rounded-2xl border border-s-border bg-s-bg-3 p-6">
          <h2 className="text-xl font-bold">Use your own syllabus</h2>
          <p className="mt-3 text-s-muted">For CBSE, ICSE or state board classes, set your own questions and marking scheme. Start with maths, science or written responses. Review diagrams, languages and complex working manually.</p>
        </div>
        <div className="rounded-2xl border border-s-border bg-s-bg-3 p-6">
          <h2 className="text-xl font-bold">Plan for your school</h2>
          <p className="my-3 text-s-muted">Discuss your class sizes, subjects and expected checking volume before choosing a plan.</p>
          <a className="font-semibold text-s-accent underline" href="/pricing">Explore pricing</a>
        </div>
      </section>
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
