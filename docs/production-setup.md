# Skoolix release and verification

## Release boundary

The checked-in code targets the Skoolix Mumbai project `lztfwdbielybwuzydvwv` and the Vercel project `skoolix`. No other project should be changed. A release requires separate approval for the database migration, provider changes, new credentials and the deployment. Never use a real student record to verify setup.

1. Inspect the migration history and backups. The new [migration 0009](../supabase/migrations/0009_accounts_and_leads.sql) requires 0001 through 0008 and the hosted Supabase Auth schema. It replaces invitation claiming to require a verified email. It adds private application session references, account preferences, lead records, a mail queue, activity history, a platform intake setting and result-release triggers. The tables use RLS and deny browser roles direct access. No school data or passwords are seeded. Do not run the local auth shim or demo seed on Supabase.
2. Use a disposable test project to verify Auth permissions and the new migration before any approved production migration. Confirm the server connection can read the necessary columns on auth.users, auth.sessions and auth.identities. Keep verified TLS and hostname checks enabled. Verify the existing private copies bucket denies public and direct end-user access. Set production variables using [.env.example](../.env.example) without putting credentials into source control, chat, screenshots or logs. Never set any SKOOLIX_TEST_HARNESS, SKOOLIX_DEMO, SKOOLIX_INSECURE_COOKIES or synthetic AI flags in hosting.
3. Existing stateless session cookies are no longer accepted. Users must sign in again. New web sessions expire after eight hours or fourteen days with Remember me and are checked against a provider session. The account settings page can revoke all application sessions. Platform suspension restricts the web app. Review direct provider and Data API access separately before exposing the service.
4. The platform owner has to be a separately verified, explicitly approved account. No registration or profile form grants this role. The owner can create organizations and invite the initial administrator. An administrator assigns teachers and groups. Families need an approved school link. Invitations are claimed by verified email at the next login. Creating an invitation does not send an email.
5. Run the synthetic regression suite and verify a protected staging deployment before approving a production release. Check that public routes have no sample switch and that anonymous requests cannot read stored copies, personal data or export leads. Do not use a production connection from tests. Keep 0009 when rolling back application code until a reviewed database rollback is ready.

## Google sign-in

Use the [Google Auth Platform](https://console.cloud.google.com/auth/clients) and the [Supabase setup guide](https://supabase.com/docs/guides/auth/social-sign-in/auth-google).

1. In the dedicated Google Cloud project, configure Branding, Audience and Data Access. Choose basic OpenID, email and profile scopes. In testing, add only authorized test accounts.
2. Create a Web application client. Use `http://localhost:3000` for the development origin and `https://skoolix-gilt.vercel.app` for production. Prefer separate development and production OAuth clients and Supabase projects.
3. The Google authorized redirect URI for Mumbai is `https://lztfwdbielybwuzydvwv.supabase.co/auth/v1/callback`. Use the corresponding project callback URI for a separate staging project. Google returns to Supabase first.
4. In the [Supabase Google provider panel](https://supabase.com/dashboard/project/lztfwdbielybwuzydvwv/auth/providers), enter the client ID and secret yourself. Keep email verification and nonce checks enabled. The app never needs the Google secret. Review [identity linking](https://supabase.com/docs/guides/auth/auth-identity-linking) and enable manual unlinking only if approved. The app requires a password and an email identity to disconnect Google.
5. In Supabase Auth URL Configuration set the production site URL and allow only the exact callback `https://skoolix-gilt.vercel.app/auth/callback`. For a separate development environment allow `http://localhost:3000/auth/callback` on the development project. Set SKOOLIX_ORIGIN and NEXT_PUBLIC_SITE_URL to the corresponding origin and enable SKOOLIX_GOOGLE_ENABLED=1 only after testing. Client-side redirects and arbitrary next URLs are not accepted.
6. Test fresh signup, returning sign-in, cancelled consent, code replay, a different browser, an existing verified email and an unverified email. Verify the provider user ID stays stable for an existing verified identity. Confirm no membership is granted from a display name or role in provider metadata.

## Password and mail

Enable Email sign-in, confirmation and strong password rules in Supabase. Supabase manages password hashes, reset codes and confirmation tokens. Configure the following [provider templates](https://supabase.com/docs/guides/auth/auth-email-templates). Use the token variable without including any real code in the source.

**Confirm signup** — Verify your Skoolix account

```html
<h2>Welcome to Skoolix</h2>
<p>Enter this code on the email verification screen to confirm your account.</p>
<p><strong>{{ .Token }}</strong></p>
<p>Keep this code private. If you did not register, you can ignore this email.</p>
```

**Reset password** — Reset your Skoolix password

```html
<h2>Reset your password</h2>
<p>Enter this code on the Skoolix reset page with your new password.</p>
<p><strong>{{ .Token }}</strong></p>
<p>If you did not request this, ignore the message and never share the code.</p>
```

The current Resend test sender is restricted. A verified sender and approved sending capacity are required for delivery to customers. Use Supabase SMTP for these two provider messages. Set MAIL_FROM, LEADS_ADMIN_EMAIL and RESEND_API_KEY only in the server environment for application mail. Confirm permission and costs before enabling SKOOLIX_MAIL_ENABLED=1. The web app uses the [Resend API](https://resend.com/docs/api-reference/emails/send-email) with per-job idempotency keys. Signups, password changes, security events, demo confirmations, scheduling and optional result updates use the private queue. The existing daily cron requires CRON_SECRET. It processes up to five emails per run, alongside immediate attempts after certain actions. Inspect queue depth and increase worker frequency or capacity only after reviewing plan limits. Six attempts move a job to manual retry. Suppress outbound mail in synthetic tests.

## Local test evidence and boundaries

The default browser command runs public desktop and phone checks followed by the authenticated school workflows. Both use an isolated loopback server with a fresh in-memory database. The local login helper is restricted to that server. It cannot verify that a real provider delivered a code. The normal login screen and public requests are checked separately from the local login helper.

For a synthetic run use a clean source tree with no environment files, no live database or provider variables and existing project dependencies. Run `npm.cmd test`, `npm.cmd run lint`, `npm.cmd run build`, then `npm.cmd run test:e2e`. The normal build fetches public fonts. For the isolated offline build the font declarations were replaced in a temporary copy, the workspace root pointed to existing dependencies, and notebook assets were excluded. Check final typography and static asset routing on a protected preview. Confirm that old sample paths and the image optimizer serve no copies. The deployment ignore file alone cannot remove files from repository history or previous deployments.

## Release checks still required

- Exercise provider errors, email delivery, Google consent, password recovery, account linking, suspension, session expiry and RLS on staging. Test with fabricated data. No mock test verifies provider delivery.
- Review data retention, private attachment limits, audit scope, platform access and applicable school consent rules before accepting customer data. Verify password reset and account deletion operational procedures.
- Review legacy screen parity in the [audit](production-audit.md). The previous fixture dashboards were isolated from routing. Some previous screens now route to a consolidated database-backed page. This is not a full parity certification.
