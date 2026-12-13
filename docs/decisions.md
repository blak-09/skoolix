# Design decisions

Short records of choices made while building, and why. Newest at the bottom.

## 1. `profiles` has no `org_id` (the one exception)

A person can belong to more than one organisation (a parent with children in a school and a coaching centre, or a teacher who also tutors). Their name and email live once in `profiles`, keyed by the login user. Org membership lives in `memberships`, which does have `org_id`. RLS on `profiles` lets a person see their own profile, plus the profiles of people they share an organisation with in a role that needs it (`can_see_profile`). The isolation tests cover it.

## 2. PGlite for local demo and tests

Docker is not installed on the build machine, and the founder must be able to run the demo with one command. PGlite is real Postgres compiled to WebAssembly. It runs the exact same migration files as Supabase, plus a small local-only file (`db/local/0000_auth_shim.sql`) that stands in for Supabase's `auth` schema. RLS, triggers and grants therefore behave the same, and the tests prove it. Production uses Supabase through `DATABASE_URL`.

## 3. Our own login session, Supabase only for sending codes

Rule 6 says the browser must talk only to our own domain (supabase.co was blocked in India in Feb–Mar 2026). So the browser never uses the Supabase client. Our server asks Supabase to send and check the email code, then issues its own signed, httpOnly session cookie. Every query runs inside a transaction that sets the Postgres role and the user id, so RLS applies exactly as it would with Supabase's own API. Personal data (email, join details) is carried between steps in short-lived httpOnly cookies, never in URLs.

## 4. School logo stored in the database, at most 300 KB, no SVG

Week 1 has no storage bucket yet. The logo is public branding, small, and needed on every page, so it is kept in `organizations.logo` and served by `/api/logo/[orgId]`. The file type is checked by its first bytes, not its name. SVG is refused because it can carry scripts. Student work will go to private storage with signed links in week 3, as rule 5 says.

## 5. Brand colour is made readable automatically

Schools pick any colour. If white text on it would fall below 4.5:1 contrast, we darken it for buttons and headers (`accessibleBrand`), and tell the admin on the branding screen.

## 6. Where the PRD and the master prompt were reconciled

- **CSV import.** The PRD allows importing good rows while showing bad ones. The master prompt says "never half-import silently". We do both: the whole file is checked and shown first. Nothing is saved until the admin confirms. Bad rows are skipped only if the admin ticks a box saying so, and the import is then all or nothing. Admission numbers already in the system are skipped, never duplicated.
- **Consent scopes.** The PRD separates consents. `privacy_notice` is required to join. `ai_checking` and `whatsapp_alerts` are optional and recorded separately with the notice version and time. Consent rows are append-only: a change adds a new row.
- **Two parents.** Mother and father join separately, each with their own login, and each is approved separately. At most 4 parent links per child.
- **Wrong code or admission number.** Both give the same message, so nobody can use the join form to discover which admission numbers exist.
- **Teacher invites.** The PRD mentions a teacher CSV. Week 1 uses a bulk email box (one email per line), which covers the same need with less to go wrong.

## 7. Text and dates

Every word on screen lives in `messages/en.json` and `messages/hi.json`. A unit test checks that both files have the same keys and placeholders, and that every key the code uses exists. Dates are shown DD/MM/YYYY in the Asia/Kolkata time zone. The Hindi was written by the AI and needs a native speaker's review before pilots.
