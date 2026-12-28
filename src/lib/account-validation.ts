import { z } from "zod";

export const workEmail = z.string().trim().toLowerCase().max(200).email();
export const strongPassword = z.string().min(12).max(72)
  .refine(value => new TextEncoder().encode(value).length <= 72 &&
    /[a-z]/.test(value) && /[A-Z]/.test(value) && /[0-9]/.test(value));
export const modes = ["login","register","verify","forgot","reset","change"] as const;
export type Mode = typeof modes[number];

export const schoolRole = z.enum(["teacher","parent","admin"]);
export type SchoolRole = z.infer<typeof schoolRole>;
export const roleNames = {teacher:"Teacher",parent:"Parent",admin:"Admin"} as const;
export const contactPhone=z.string().trim().max(24).transform(v=>v.replace(/[ ()-]/g,""))
  .pipe(z.string().regex(/^(\+?[0-9]{10,13})?$/));
export const signupDetails=z.object({
  full_name:z.string().trim().min(2).max(120),
  contact_phone:contactPhone,
  interest:schoolRole,
});
