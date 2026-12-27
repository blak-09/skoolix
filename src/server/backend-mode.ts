import "server-only";


/** Keep the old OTP flow available only to the disposable local test suite. */
export function localOtpHarness() {
  return process.env.SKOOLIX_TEST_HARNESS==="1" && !process.env.VERCEL && !process.env.VERCEL_ENV && !process.env.SUPABASE_SERVICE_ROLE_KEY && !process.env.DATABASE_URL && !process.env.SUPABASE_URL &&
    !process.env.SKOOLIX_PROJECT_REF && process.env.SKOOLIX_DEMO === "1" &&
    process.env.SKOOLIX_DATA_DIR === "memory" && process.env.SKOOLIX_BACKEND === "1";
}
