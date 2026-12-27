import { getTranslations } from "next-intl/server";
import { SignInScreen } from "./sign-in-screen";

export async function generateMetadata() {
  const t = await getTranslations("signIn");
  return { title: t("metaTitle"), robots: { index: false } };
}

export default function SignInPage() {
  return <SignInScreen />;
}
