import { expect, it } from "vitest";
import { assertTarget } from "@/server/db/target";
import { failureCategory } from "@/server/db/readiness";

it("never forwards a driver message or unrecognized code to logs", () => {
  expect(failureCategory(Object.assign(new Error("sensitive detail"), {code:"28P01"}))).toBe("credentials");
  expect(failureCategory({code:"sensitive detail"})).toBe("other");
  expect(failureCategory(null)).toBe("other");
});

const ref = "abcdefghijklmnopqrst";
const env = {
  SKOOLIX_PROJECT_REF:ref, SUPABASE_URL:"https://"+ref+".supabase.co",
  DATABASE_URL:"postgres://postgres."+ref+":synthetic@aws-0-ap-south-1.pooler.supabase.com:5432/postgres",
  SUPABASE_ANON_KEY:"public-test", SUPABASE_SERVICE_ROLE_KEY:"private-test", SESSION_SECRET:"x".repeat(32),
};
it("requires a matching project, secure connection and complete server configuration", () => {
  expect(() => assertTarget(env)).not.toThrow();
  expect(() => assertTarget({...env, VERCEL_ENV:"production"})).toThrow(/target/);
  for (const bad of [{SKOOLIX_DEMO:"1"},{SESSION_SECRET:""},{SUPABASE_URL:"https://unrelated.example"},
    {SUPABASE_ANON_KEY:"sb_secret_synthetic"},{SUPABASE_SERVICE_ROLE_KEY:"sb_publishable_synthetic"},
    {DATABASE_URL:env.DATABASE_URL+"?sslmode=disable"},{SKOOLIX_SYNTHETIC_AI:"1"}])
    expect(() => assertTarget({...env,...bad})).toThrow();
  expect(() => assertTarget({...env,DATABASE_URL:env.DATABASE_URL.replace(":5432",":6543")},true)).toThrow();
});
