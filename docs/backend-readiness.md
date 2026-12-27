# Skoolix backend handoff

## Local scope

The public password demo opens sample dashboards. Its cookie has no authority over /live. Production OTP actions are paused. The database workflows below require an authenticated school session. For testing, use the disposable backend harness without any environment files, credentials or real samples.

### School operations

- Admins preview student CSVs before confirming. Preview is read-only. The server checks the file and current school year again in the import transaction. Invalid or duplicate admissions block the batch.
- Admins handle school-wide family requests. Class teachers see pending requests for their own students. Each decision goes through the database function that locks the request, checks scope and records the decision. Rejection requires a reason.
- Teachers record attendance and updates at /live/teacher/records. Identical page uploads are grouped within one work item across different submissions. Only the teacher sees these matches. This does not detect similar handwriting or assign a penalty.
- Families see homework reminders and subject totals calculated from released results on their dashboard. The summary covers the displayed records, up to 20 homework submissions and 20 published tests per child. It is not a report card. No external notifications are sent automatically.

### Copies

The web uploader converts one PDF into up to six JPEG images in the browser with PDF.js. The PDF and combined output each have a 4 MiB limit. Only the images are uploaded. Direct API callers sending raw PDFs still require the configured server renderer. A teacher may request a draft on a device with the multimodal Chrome model already available. Unsupported devices require manual marking.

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
