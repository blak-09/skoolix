# Skoolix pilot development report

Local changes against commit 5d19c38. No push, deployment, live SQL, identity provisioning, SMTP change, paid service or software installation was performed for this release. This release is not ready for a live school until the external acceptance steps in [the setup guide](pilot-setup.md) pass.

## Audit and root causes

The existing Next.js 16 application uses React 19, TypeScript, Tailwind, next-intl, Zod, Supabase Auth and Storage, PostgreSQL, private HTTP-only session cookies and server actions. Route checks live in server layouts, pages and actions, not a single global middleware. The previous application already had role-specific dashboards, a lead inbox, signed-in homework and exam flows, class records, a directory and nine migrations.

- Signup always redirected to a code screen even when the provider returned a session. Password recovery depended on email. The application also automatically claimed staff invitations solely by matching a confirmed email. Disabling confirmation under that rule could transfer staff access to the wrong user.
- Sign-in already used provider password validation, a provider session check, database-backed rate limits and expiring application cookies. The precise hosted failure is unconfirmed. The provider connector did not return the expected project metadata. Live configuration and secret values were not inspected.
- Demo buttons led to contact. The previous lead form lacked several intake fields, duplicate controls and an atomic link to a school. Administrators could import CSV but had no dedicated single-student creation action.
- Some marketing text conflated a demonstration and an approved evaluation. The existing illustrative notebook remains separate from real grading. Website grading remains teacher-reviewed and external AI calls remain disabled outside the isolated synthetic harness.

## Changes

- Public password sign-in, role-directed signup, invitation activation for existing accounts, recovery requests, single-use staff and reset credentials, and role-gated dashboard aliases. The production signup flow requires an actual Supabase session. No application code sets a provider confirmation timestamp. A test-only local login harness remains available under strict local flags.
- The database runner applies db/pilot/access.sql after the existing nine files. Private tables hold hashed activation and recovery tokens, staff details and school setup, with RLS and restricted grants. The migration disables email-only staff claiming, limits membership changes, adds lead statuses and an index, and protects school setup reads/writes. Existing migration files and user records remain intact. No change has been applied to hosted data.
- Demo intake, appointment preferences, inbox search and status management, notes, export and linking an approved lead to a new institution. Server validation and rate limits apply. Email delivery is independent of the saved request.
- Super Admin is the existing platform role. School Admin is the organization admin. A server-only operator script provisions the first owner by independently verified provider UUID. No public owner route grants access.
- Setup progress uses saved profile data and actual school records. Academic year defaults to the existing current year. Classes, subject management, staff activation, teacher status, direct student enrollment, CSV import, and parent approval reuse the existing school tools. Invitations are issued in two steps so administrators choose a class and subject before sharing a credential.
- Parent uploads now include a private browser preview. Assignments, attendance, manual grading, review and release retain the existing data model. Teacher and admin dashboards include database counts. The current class roster is used for the admin homework denominator. Historical roster snapshots are not available.

## Results

| Check | Local outcome |
| --- | --- |
| Unit and database | 286 passed across 32 files, including migration replay, code expiry and role restrictions |
| Backend browser | 16 passed on the final build, including one synthetic school from lead to approved homework |
| Marketing and PWA | 40 passed across desktop and mobile projects |
| Lint | Changed files passed. ESLint across src, tests and scripts returned no errors |
| TypeScript and build | Isolated production-mode Next build passed, 38 static generation tasks |
| Managed Supabase login and signup, live recovery and bootstrap | Unverified |
| Deployment | Local files only |

The end-to-end test exercised persisted school creation, fresh admin and teacher invitations, profile persistence after reload, student enrollment and editing, pending and approved parent access, preview and submission of a synthetic PDF, teacher feedback, manual approval, and browser back navigation after signing out each role. Its in-memory database is disposable. Restart persistence on a hosted database has not been verified.

## Validation boundaries

- Tests use synthetic data and real PostgreSQL-compatible transactions in PGlite. Local browser identities use the isolated test entry point. Provider-response unit tests use controlled substitutes. No managed Supabase authentication, external AI, real student copy, email or hosted storage was exercised.
- The isolated Next production-mode build substitutes local font placeholders for network-loaded fonts. The source still uses the original font configuration. The mirror does not reproduce Vercel infrastructure.
- Browser tests include desktop Chromium and mobile emulation. Physical devices, Safari, throttled networks and a production bundle with downloaded fonts still need verification.

## Outstanding work and risks

- P0 external acceptance. Review the migration on an isolated database, confirm Auth settings, test valid and rejected Supabase password signup, duplicate emails, password changes, account recovery, owner provisioning, provider sign-out and storage under actual RLS. Verify Google identity collisions separately. Signup is off by default. No preview or production changes are approved for this release.
- Independent checks of staff and guardian identity are essential. Password signup without mandatory email confirmation does not establish control of a mailbox. A leaked activation token plus control of the matching account could grant access. No token should be shared in logs, URLs or chat. The password recovery operator must verify identity independently. Recovery for the platform owner requires the provider operator. The upstream reset and the database cannot share a transaction. If the provider rejects the update, issue a new token.
- The wizard records current-year confirmation and derives progress from school records. Selecting a custom year, formal academic rollover, advanced multi-class invitations, institution-wide suspension, full parent revocation controls and complete school branding across all portals remain incomplete. The activation screen accepts a code rather than presenting an invitation summary before registration. Existing accounts can request additional child links. Parent invitation codes are not issued.
- P1 and P2 remaining. No dedicated resubmission-for-correction workflow, consolidated notification centre, two-way meeting requests, full announcements, subscription or pilot programme management, detailed support queues, or advanced report builder. Some navigation remains grouped under existing pages. New labels are primarily English. The existing locale switch remains. Some older marketing and policy descriptions require review before public launch.
- No claims about actual AI accuracy. Validate against consented synthetic or authorized evaluation material and review confidence handling before enabling any additional model. Teacher approval remains mandatory.
- Review direct Supabase API grants, token-handling procedures, account linking, old accounts awaiting verification, rate limits and backup/rollback in a dedicated preview before considering production.

See [the setup guide](pilot-setup.md) for environment names, commands, owner setup and operator steps.

## Files created

- `db/pilot/access.sql`
- `docs/pilot-checklist.md`
- `docs/pilot-report.md`
- `docs/pilot-setup.md`
- `scripts/bootstrap-owner.mts`
- `src/app/(live)/forgot-password/page.tsx`
- `src/app/(live)/join/parent/page.tsx`
- `src/app/(live)/join/teacher/page.tsx`
- `src/app/(live)/live/issue.ts`
- `src/app/(live)/reset-password/page.tsx`
- `src/app/(live)/school-admin/[[...path]]/page.tsx`
- `src/app/(live)/super-admin/[[...path]]/page.tsx`
- `src/app/(marketing)/request-demo/page.tsx`
- `src/components/live/issue-code.tsx`
- `src/components/live/private-history.tsx`
- `src/components/live/setup-guide.tsx`
- `src/components/live/staff-fields.tsx`
- `src/server/pilot.ts`
- `tests/backend/pilot.spec.ts`
- `tests/db/pilot.test.ts`

## Files modified

- `.env.example`
- `src/app/(live)/live/account/page.tsx`
- `src/app/(live)/live/admin/page.tsx`
- `src/app/(live)/live/directory/page.tsx`
- `src/app/(live)/live/join/page.tsx`
- `src/app/(live)/live/parent/page.tsx`
- `src/app/(live)/live/platform/export/route.ts`
- `src/app/(live)/live/platform/page.tsx`
- `src/app/(live)/live/teacher/page.tsx`
- `src/app/(live)/login/page.tsx`
- `src/app/(live)/login/password.ts`
- `src/app/lead-actions.ts`
- `src/app/sitemap.ts`
- `src/components/live/account-form.tsx`
- `src/components/live/copy-upload.tsx`
- `src/components/live/live-shell.tsx`
- `src/components/marketing/demo-form.tsx`
- `src/components/marketing/footer.tsx`
- `src/components/marketing/header.tsx`
- `src/components/marketing/home/hero.tsx`
- `src/components/marketing/home/sections-b.tsx`
- `src/components/marketing/page-parts.tsx`
- `src/lib/account-validation.ts`
- `src/lib/leads.ts`
- `src/server/auth/production.ts`
- `src/server/db/migrate.ts`
- `src/server/leads.ts`
- `tests/backend/login-copy.spec.ts`
- `tests/backend/login-ui.spec.ts`
- `tests/db/join-and-audit.test.ts`
- `tests/db/roles.test.ts`
- `tests/e2e/marketing.spec.ts`
- `tests/email-login.test.ts`
