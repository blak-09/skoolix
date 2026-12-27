# Skoolix AI

A school-branded website and phone app for Indian budget private schools (classes 6–12) and coaching centres. Students do their work on paper, AI helps check it, teachers stay in control, and parents stay informed.

The full product brief is in [CLAUDE.md](CLAUDE.md). Design decisions are in [docs/decisions.md](docs/decisions.md).

## Try the demo (no accounts needed)

```powershell
npm install
npm run dev
```

Open http://localhost:3000 and log in with any demo email. No real email is sent: the 6-digit code is shown on screen.

| Email | Who |
| --- | --- |
| principal@sunrise.test | Admin of Sunrise Public School (code `SUNRSE`) |
| meena@sunrise.test | Teacher, class teacher of 8 B |
| ravi@sunrise.test | Teacher, Science in 7 A |
| asha@parents.test | Parent, approved mother of Aarav (8 B) |
| vikram@parents.test | Parent, request still waiting |
| owner@brightfuture.test | Admin of Bright Future Coaching (code `BRIGHT`) |
| founder@skoolix.test | Skoolix team (creates organisations) |

To join as a new parent, log in with any new email, then use school code `SUNRSE` and admission number `S-1002` (Diya, 8 B).

Use synthetic data only. Keep local data in `.data/` private.

## Database-backed dashboards

Open `/login` with a seeded account to use the database locally. Set
`SKOOLIX_BACKEND=1` in `.env.local` and restart Next.js to send the website’s
sign-in link and demo dashboard URLs through the same login. A configured
`DATABASE_URL` enables this automatically and requires Supabase Auth.
Teachers review homework and tests, record attendance and post class updates.
Parents request access at `/live/join`. Admins approve requests, import student
CSVs, assign classes and view reports. Uploaded PDFs and photos remain private.
See [backend readiness](docs/backend-readiness.md) for limits, access rules,
synthetic tests and the separate approvals needed for a hosted project.

## Handwriting checks

Use only fabricated examples in an isolated test workspace.
`npm.cmd run handwriting:prepare` creates the local template described in
[the example](docs/handwriting.example.json). Use a separate, synthetic-only
fixture directory for offline checks. Never reuse a folder containing student work.
The optional `test:handwriting` and `test:gemini` commands contact an external
provider and may incur charges. They are excluded from local verification.

## Checks

```powershell
npm run lint
```

```powershell
npm run typecheck
```

```powershell
npm test
```

```powershell
npm run build; npm run test:e2e
```

- `npm test`: database security tests (every table has row-level security; organisation A can never read or write organisation B; parents see only approved children; teachers only their classes; consent before joining; append-only audit log; CSV import never half-imports) plus unit tests.
- `npm run test:e2e`: browser tests on a phone and a laptop screen: accessibility (WCAG 2.2 AA, with axe), Hindi rendering, the full parent join and approval flow, and role guards.

GitHub Actions runs all of these on every push ([.github/workflows/ci.yml](.github/workflows/ci.yml)).

## How it is built

- Next.js (App Router, TypeScript, Tailwind), next-intl for English and Hindi (`messages/en.json`, `messages/hi.json`).
- Postgres with row-level security on every table (`supabase/migrations/`). Every page query runs as the logged-in user, so the database itself enforces tenant isolation.
- All database and login calls happen on our server. The browser only talks to our own domain (also enforced by the Content Security Policy).
- Locally and in tests the same migrations run on PGlite (Postgres compiled to WebAssembly), so no Docker is needed.
