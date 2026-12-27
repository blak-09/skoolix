import { z } from "zod";
export const schema = z.object({
  name: z.string().trim().min(2, "name").max(80, "name"),
  role: z.enum(["principal", "owner", "teacher", "admin", "other"], { message: "role" }),
  org: z.string().trim().min(2, "org").max(120, "org"),
  orgType: z.enum(["school", "coaching"], { message: "orgType" }),
  city: z.string().trim().min(2, "city").max(60, "city"),
  // Indian mobile: 10 digits starting 6 to 9; spaces, dashes and +91 are allowed while typing.
  phone: z.string().transform((v) => v.replace(/[\s-]/g, "").replace(/^(\+91|0)/, "")).pipe(z.string().regex(/^[6-9]\d{9}$/, "phone")),
  email: z.string().trim().toLowerCase().max(200).email("email"),
  students: z.enum(["lt200", "200to500", "500to1000", "gt1000"], { message: "students" }),
  language: z.enum(["en", "hi"]),
  requirements: z.string().trim().max(1000).optional(),
  preferred: z.union([z.literal(""),z.iso.date()]).optional(),
  message: z.string().max(1000).optional(),
  consent: z.literal(true, { message: "consent" }),
});
export const statuses=["new","contacted","scheduled","completed","converted","rejected"] as const;
