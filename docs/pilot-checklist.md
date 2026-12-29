# Skoolix pilot checklist

Base 5d19c38. Next 16 App Router, Supabase Auth, PostgreSQL with RLS, private Storage, server actions, PGlite fixtures, Vitest and Playwright. Existing marketing and school pages, upload validators, class records, approvals, directory, audit, session guard, lead inbox and private file route remain in use.

- [x] Inventory application routes, server actions, roles, schema 0001–0009, environment names, test harness and previous production checks.
- [x] P0. Replace email-based staff grants before any provider confirmation change. Keep Supabase password verification, rate limits and account suspension. Remove public OTP UI. Provide administrator-assisted reset.
- [x] P0. Dedicated demo intake, duplicate control, persistent request, review and linked school conversion.
- [x] P0. Bootstrap by known provider UUID, scoped invitations, explicit parent consent, class and student setup.
- [x] P0. Run synthetic onboarding, RLS and sign-out tests, typecheck, lint and build.
- [x] P1. Verify academic workflows. P2. Report remaining gaps.
- [ ] External gate. Separate preview database and authorization for provider, schema, credentials and deployment. Never point synthetic flows at production.
