import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { DemoForm, type DemoFormText } from "@/components/marketing/demo-form";

export const metadata={title:"Register a school"};
export default async function RegisterSchool(){
  const t=await getTranslations("mkt");
  return <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 lg:grid-cols-[1fr_1.45fr]">
    <section>
      <h1 className="font-display text-4xl font-bold text-s-text">Register a school</h1>
      <p className="mt-5 text-lg text-s-text">Start here if you manage a school or coaching centre. No staff code is required to apply.</p>
      <ol className="my-6 list-decimal space-y-3 pl-5 text-s-text">
        <li>Submit your institution and work contact details.</li>
        <li>Skoolix reviews your role and issues a private admin code after approval.</li>
        <li>Sign in with the approved email, activate your school, then invite teachers and approve parent requests.</li>
      </ol>
      <Link href="/live/join?role=admin" className="font-semibold text-s-accent underline">Already have a code? Activate admin access</Link>
    </section>
    <div className="site-legacy rounded-3xl bg-white p-6 text-ink sm:p-8">
      <DemoForm variant="school" text={t.raw("form") as DemoFormText}/>
    </div>
  </div>;
}
