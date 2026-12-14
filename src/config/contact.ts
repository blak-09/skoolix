/**
 * Public contact details for the website footer. Fill these in before launch, either here
 * or with NEXT_PUBLIC_CONTACT_EMAIL / NEXT_PUBLIC_CONTACT_PHONE / NEXT_PUBLIC_CONTACT_WHATSAPP. While a value is empty,
 * the site simply does not show it (no "placeholder" text).
 */
export const CONTACT = {
  email: (process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "").trim(),
  /** As people should read it, e.g. "+91 98xxx xxxxx". */
  phone: (process.env.NEXT_PUBLIC_CONTACT_PHONE ?? "").trim(),
  /** WhatsApp number with country code, e.g. "+91 98xxx xxxxx". The chat button shows only when set. */
  whatsapp: (process.env.NEXT_PUBLIC_CONTACT_WHATSAPP ?? "").trim(),
};
