# Skoolix backend handoff

## Local scope

Use a disposable workspace without environment files, credentials or real samples. Use synthetic school accounts only. The database-backed area starts at `/login`. Admins manage classes, teacher assignments, CSV imports and family access. Teachers enter attendance and updates at `/live/teacher/records`. Parents join via `/live/join`.

Upload one PDF or photos, up to six pages and 4 MiB combined. The server requires an approved absolute path in `SKOOLIX_PDFTOPPM` for PDF rendering. It converts pages to images, cleans up temporary files and stores the images privately. Missing rendering support blocks PDFs. Use photos in that case. Do not assume the local executable is present on a hosted server.

When AI is unavailable, teachers mark the copy. External checking in the website requires the isolated synthetic demo harness with an in-memory database, explicit opt-in and provider configuration. Remote database mode blocks that opt-in. Never use the harness for student data. Changing this boundary requires a separate data handling decision and implementation review.

A suggestion goes to an assigned teacher for review, including question numbers, limits and marks. A teacher must confirm homework results. Tests require teacher approval and a separate publication step. Family access depends on the approved child link. Internal suggestions and answer keys stay private.

## Offline verification

With dependencies already available and no provider or database credentials, use `npm.cmd test` for database and unit checks. Set the local renderer path for the PDF checks. Run `npm.cmd run test:backend` only against an isolated synthetic build with the installed browser. Do not run external model scripts. Check that:

- Another school and an unrelated teacher cannot read records or retrieve the answer key.
- Invalid question maxima fail. Mock suggestions of 2/4 can be corrected to 1.5/4. Only the teacher's published result reaches the family.
- A two-page synthetic PDF stays inaccessible to the family until publication, even after approval. The browser fixture has separate scores of 1/1 and 0/1.
- Admin import changes totals and a new family needs approval. Attendance corrections update the family report.

These checks cover application behavior. They cannot measure model accuracy, delivered OTPs, hosted Storage policies or production isolation.

## Approval gates

1. Select an empty, dedicated Supabase project. Proposed name **Skoolix**, Mumbai (`ap-south-1`). Confirm organization, plan, costs and actual project reference before provisioning or changing anything. Never reuse another application's project.
2. Review [migrations](../supabase/migrations/) 0001 through 0008 on the exact target. Earlier scripts revoke public-schema privileges broadly. Review existing functions, grants, tables and backups manually. The migration guard checks project URLs, TLS, explicit `--target=<approved-reference>` and migration history. It cannot prove that all unrelated objects are absent. Never apply the demo seed remotely. Use a disposable staging project first.
3. Separately approve email OTP configuration, a private `copies` bucket with direct client access denied, server-only database and Storage access, session signing and initial school administrator provisioning. Review the names in [the configuration template](../.env.example). Keep values out of chat, source control and logs. Check policies using synthetic accounts before inviting users.
4. Approve a sandboxed, resource-limited PDF renderer for the target runtime. Verify upload limits, temporary file cleanup and file access with synthetic pages. Approve a separate preview deployment to Vercel project `skoolix` before production promotion. Keep external grading disabled. Stop on failed isolation checks and retain the previous deployment.

See [Supabase row security](https://supabase.com/docs/guides/database/postgres/row-level-security) and [connection options](https://supabase.com/docs/guides/database/connecting-to-postgres).
