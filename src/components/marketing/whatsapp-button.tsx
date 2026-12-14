import { MessageCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { CONTACT } from "@/config/contact";

/** A floating "chat on WhatsApp" link. Shown only when a real number is configured. Just a link: no script. */
export async function WhatsAppButton() {
  if (!CONTACT.whatsapp) return null;
  const t = await getTranslations("mkt.footer");
  const digits = CONTACT.whatsapp.replace(/\D/g, "");
  return (
    <a
      href={`https://wa.me/${digits}`}
      target="_blank"
      rel="noopener noreferrer"
      className="fixed bottom-5 right-5 z-40 inline-flex min-h-14 items-center gap-2 rounded-full bg-[#1F7A47] px-5 font-semibold text-white shadow-[0_12px_30px_-10px_rgb(0_0_0/0.6)] hover:bg-[#186338]"
    >
      <MessageCircle className="size-6" aria-hidden />
      <span>{t("whatsapp")}</span>
    </a>
  );
}
