import { z } from "zod";

export const workEmail = z.string().trim().toLowerCase().max(200).email();
export const strongPassword = z.string().min(12).max(72)
  .refine(value => new TextEncoder().encode(value).length <= 72 &&
    /[a-z]/.test(value) && /[A-Z]/.test(value) && /[0-9]/.test(value));
export const modes = ["login","register","verify","forgot","reset","change"] as const;
export type Mode = typeof modes[number];
