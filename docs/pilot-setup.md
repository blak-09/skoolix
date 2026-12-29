# Skoolix pilot setup

This release is local. Production still uses the previous authentication and database rules. No hosted migration, account provisioning, deployment, or provider change has been made.

## 1. Run the isolated checks

Use a clean working copy with the existing dependencies and no production environment files or credentials. The development harness requires an in-memory database. It refuses hosted or Supabase configurations. Do not use real families or credentials.

```powershell
$env:NEXT_TELEMETRY_DISABLED = '1'
$env:SKOOLIX_PDFTOPPM = (Get-Command pdftoppm).Source
node node_modules/vitest/vitest.mjs run --maxWorkers=2
npm.cmd run db:check
npm.cmd run typecheck
npm.cmd run build
node node_modules/@playwright/test/cli.js test -c playwright.backend.config.ts
node node_modules/@playwright/test/cli.js test
```

The two PDF rasterizer cases need an existing pdftoppm. The website uses PDF.js. The ordinary Next.js build uses Google fonts. The offline validation build used a separate source mirror with local font stand-ins. Do not use the Gemini test command for these checks.

## 2. Prepare an isolated Supabase target later

Only proceed with separate authorization for hosted resources, persistent access and security settings. Never reuse a production database or another application. Use an isolated Skoolix project with a verified project reference and no real student data. Stop if this would incur charges.

- Configure server-only variables through a secure operator session. Never paste credential values in chat, terminal arguments, logs, or Git.
- For migrations use the direct database or session pooler on port 5432. Use an approved endpoint with a matching project reference, the existing Supabase CA, hostname verification and TLS. Use the postgres database. See src/server/db/target.ts.
- Set SKOOLIX_PROJECT_REF, SUPABASE_URL and DATABASE_URL. Keep SKOOLIX_PASSWORD_SIGNUP disabled. Do not enable the test harness or insecure cookies.
- Review supabase/migrations/0001 through 0009 and db/pilot/access.sql. The existing project runner includes the last file explicitly. Running only the Supabase migrations directory misses this upgrade. Back up any existing target. Never use a reset or seed command against a hosted database.
- With the variables already securely injected, the approved migration command for the isolated target is below. It refuses a different target reference and an occupied untracked public schema.

```powershell
node --import tsx scripts/migrate.mts "--target=$env:SKOOLIX_PROJECT_REF"
```

Confirm private.schema_migrations includes pilot/access.sql. Confirm public.claim_invitations() has no email-based grant behavior and private tables have no anonymous access. Old outstanding invitations require new activation codes. Install the corresponding app release during a controlled cutover. Reverting only the app could leave invitations unusable.

## 3. Configure the isolated app and authentication

1. Provide SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, and a strong random SESSION_SECRET of at least 32 characters to the server. Set SKOOLIX_ORIGIN and NEXT_PUBLIC_SITE_URL to the exact app origin. For local use, use http://localhost:3000. Never copy server secrets to NEXT_PUBLIC variables.
2. Keep SKOOLIX_MAIL_ENABLED, SKOOLIX_GOOGLE_ENABLED and SKOOLIX_PASSWORD_SIGNUP off initially. RESEND_API_KEY, MAIL_FROM, LEADS_ADMIN_EMAIL, CRON_SECRET, GEMINI_API_KEY and AI_PILOT_CODE are unnecessary for the core manual pilot. The optional public contact variables are listed in .env.example.
3. Configure the isolated private copies bucket for JPEG, PNG and WebP with a 4 MiB maximum per page. No public object read. Test the authorized file endpoint with synthetic images.
4. Only after the application and migration are ready, review the isolated Supabase Email provider. Enable password authentication and signup. For this password-only pilot, turn off Confirm Email only after explicit approval. This setting affects the whole Supabase project. A provider session then does not prove mailbox ownership. Confirm staff identity independently, never accept a parent solely on a matching email or admission number, and protect direct provider signup with appropriate limits. Do not manually mark accounts verified. Existing unconfirmed accounts require a separate provider review.
5. Review provider identity linking before combining Google with password-only registration. Leave Google off for the initial isolated pilot. If later authorized, register the isolated Supabase Auth callback in Google Cloud, allow the exact app origin plus /auth/callback in Supabase, and test existing account collisions and cancellation before enabling SKOOLIX_GOOGLE_ENABLED. Review [Supabase identity linking](https://supabase.com/docs/guides/auth/auth-identity-linking) and [Auth configuration](https://supabase.com/docs/guides/auth/general-configuration).
6. Enable SKOOLIX_PASSWORD_SIGNUP=1 only on that isolated target and restart the app. Confirm registration returns a real provider session and no mandatory email challenge. Unexpected missing sessions fail closed. No provider security setting is changed by this flag.
7. For local development against this isolated provider, run npm.cmd run dev and visit /sign-in. Keep the provider and database reference paired. Never run the synthetic browser suite against that provider.

## 4. Provision the first platform owner

Use an independently verified, operator-controlled Supabase Auth identity with a strong password. Establish it through an approved provider workflow, sign in once to create its Skoolix profile, then sign out. A matching email is insufficient. Verify the Auth user UUID out of band and make sure only the intended owner controls it. Supply that UUID through SKOOLIX_BOOTSTRAP_USER_ID in the operator environment only.

```powershell
node --import tsx scripts/bootstrap-owner.mts "--target=$env:SKOOLIX_PROJECT_REF"
```

The script checks the explicit target, uses a transaction and lock, rejects an existing different owner, records an activity event and removes prior Skoolix sessions. Remove the temporary environment variable afterward. Sign in again and open /super-admin. Never run this script as part of a deployment. No owner was created during development.

## 5. Exercise the pilot with synthetic identities

1. Submit /request-demo. Record the reference. In /super-admin find the request, record notes, select approved and save. Open it again to create the institution. A requested appointment remains unconfirmed until separately scheduled.
2. Open School admin activations. Independently confirm the recipient. Issue and share the 48-hour code privately. Reissuing replaces the old code. Never share tokens through URLs, chat, logs or screenshots.
3. New staff use /join/teacher or Create account and choose the appropriate staff role. An invitation fixes the actual role. Existing users sign in and open Account → Activate staff invitation. A role selection never changes permissions.
4. In /school-admin complete the profile, confirm the current academic year and open Directory. Add a class or batch and a student. Open the school tools to manage subjects and import CSV. Invite a teacher, select the assigned class and subject, then issue the teacher code. More assignments can be made after activation.
5. Give approved contacts the school code through an independent school channel. At /join/parent a parent supplies their own details, the code, admission number, relationship and consent. Check the pending screen hides all child data. Verify guardianship separately before school approval.
6. The teacher creates homework. The parent previews the PDF or photos, submits, and waits for teacher review. Approving homework shares feedback. Exams require a separate publish step. Verify unrelated families cannot access the file and sign out of each account.
7. For recovery, request help at /forgot-password. A platform administrator must confirm identity independently before issuing a 15-minute token under Account recovery. Share it privately. The user enters the token, account email and new password at /reset-password. A consumed token cannot be reused even after an upstream failure. Platform owner recovery stays with the authorized provider operator.

## Release gates

No production rollout until all of the above passes in isolation with a real provider, followed by a separately approved preview and production decision. Review existing accounts, migrations, storage policy, provider rate limits, identity linking, data retention and rollback together. No paid service is required by the local suite.
