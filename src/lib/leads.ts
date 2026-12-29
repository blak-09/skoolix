import { z } from "zod";
export const schema = z.object({
  purpose: z.literal("school_registration").optional(),
  name: z.string().trim().min(2, "name").max(80, "name"),
  role: z.enum(["principal", "owner", "teacher", "admin", "director","coaching_owner", "other"], { message: "role" }),
  org: z.string().trim().min(2, "org").max(120, "org"),
  orgType: z.enum(["school", "coaching","government","tuition","other"], { message: "orgType" }),
  city: z.string().trim().min(2, "city").max(60, "city"),
  // Indian mobile: 10 digits starting 6 to 9; spaces, dashes and +91 are allowed while typing.
  phone: z.string().transform((v) => v.replace(/[\s-]/g, "").replace(/^(\+91|0)/, "")).pipe(z.string().regex(/^[6-9]\d{9}$/, "phone")),
  email: z.string().trim().toLowerCase().max(200).email("email"),
  students: z.enum(["lt100","100to300","301to500","501to1000","1001to2000","gt2000","lt200", "200to500", "500to1000", "gt1000"], { message: "students" }),
  language: z.enum(["en", "hi"]),
  state:z.string().trim().min(2).max(60).optional(),
  teachers:z.string().regex(/^([1-9][0-9]{0,5})?$/).optional(),
  mode:z.enum(["Online","In-person"]).optional(),
  time:z.union([z.literal(""),z.iso.time({precision:-1})]).optional(),
  features:z.array(z.enum(["AI Homework Checking","AI Test Evaluation","Attendance Management","Parent Communication","Academic Reports","Complete School Management"])).min(1).max(6).optional(),
  requirements: z.string().trim().max(1000).optional(),
  preferred: z.union([z.literal(""),z.iso.date()]).optional(),
  message: z.string().max(1000).optional(),
  consent: z.literal(true, { message: "consent" }),
});
export const statuses=["new","contacted","scheduled","completed","approved","pilot","converted","rejected"] as const;
