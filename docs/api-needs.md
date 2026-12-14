# What the frontend needs from the backend

Every screen reads and writes only through `src/lib/api`. Today those functions work on a fake database kept in the browser (IndexedDB). To connect the real backend, keep each function's name, inputs and output, and replace its body with a call to our own domain. Screens do not change.

This document lists every read and write the frontend uses: what goes in, what comes out, who may call it, and what else must happen (audit, alerts). Use it as the starting list for the backend work.

## Rules that apply to every call

- **Our own domain only.** The browser calls `/api/...` on our domain. It never calls Supabase or any storage host directly (CLAUDE.md rule 6).
- **Who is calling comes from the session**, never from the request body. Today the demo drawer supplies `{ orgType, viewer: { role, userId, studentId } }` (see `src/lib/api/client.ts`). On the server this comes from the signed session cookie and `memberships`.
- **One organisation at a time.** Every row read or written has the caller's `org_id`. Row Level Security enforces it. The checks in `src/lib/api/access.ts` (`parentStudentIds`, `teacherGroupIds`, `canSeeStudent`, `publishedMarks`) are the rules the RLS policies must match.
- **Errors** use one shape, `ApiError(code)`, with these codes:
  - `forbidden`: not allowed;
  - `not_found`: missing, or not yours (the two look the same on purpose);
  - `invalid`: bad input;
  - `offline`: no connection while writing;
  - `server`: anything else.

  Screens show a calm message for each code. Never send internal details.
- **Audit.** Every call marked *Audited* below adds one append-only `audit_log` row with who, role, action code, a short target text, and time. The action codes are listed at the end.
- **Alerts.** Calls marked *Alerts parent* create notifications through one function (`notifyParents`). The real one must respect quiet hours, the parent's channels and the caps in alert settings.
- **No personal data in logs.** Never log names, marks, phone numbers or image content.
- **Dates.** ISO strings (`YYYY-MM-DD`, or full ISO time), in Asia/Kolkata. The academic year runs April to March.

Roles: **parent**, **teacher**, **admin** (principal or owner), and **public** (not signed in). "Own child" means linked through an **approved** `parent_links` row. "Own group" means the teacher teaches a subject there, or is its class teacher.

## Sign-in and joining (`auth.ts`)

| Function | Inputs | Output | Who | Notes |
|---|---|---|---|---|
| `requestOtp` | phone | `{ sent: true }` | public | Always answers "sent", so nobody learns which numbers have accounts. Rate-limited per phone and per IP. |
| `verifySignIn` | phone, otp | `{ role, name }` and a session cookie | public | Only now may it say "no account". Rate-limited. |
| `startJoin` | org code, admission no, phone | `{ ok }` | public | Checks only the code. A wrong code and an unknown admission number give the same answer. |
| `verifyJoinOtp` | otp | `{ ok }` | public | Second step of joining. |
| `completeJoin` | `JoinRequest` (name, relationship, consents, notice version) | `{ linkId }` | public, after OTP | Refuses without consent to the privacy notice. Records the notice version and time in `consents`. Creates a **pending** parent link. *Audited* (`consent.give`, `parent_link.request`). |
| `getJoinStatus` | linkId | `pending` / `approved` / `rejected` | the person who asked | No child details before approval. |
| `demoDecideJoin` | linkId, decision | — | **demo only** | Never build this on the server. |

Privacy notice version today: `2026-12-draft-1` (`src/server/privacy.ts`), pending lawyer review.

## Anyone signed in (`index.ts`)

| Function | Output | Notes |
|---|---|---|
| `getOrg` | Organisation: name, city, type (school or coaching), initials, theme, logo, join code | The logo is a public branding file served from `/api/logo/[orgId]` (decisions.md 4). Today every role gets the join code. It is printed on the parent letter, so it is not secret, but the real backend should send it only to staff. |
| `getMe` | own name and role | |
| `getNotifications` | own notifications, newest first | Each has a kind, params, link and read flag. Text is built in the browser from translation files, so the server sends only kinds and params. |
| `markNotificationsRead` | — | Own notifications only. |

## Parent (`index.ts`, `parent.ts`): own approved child only

| Function | Inputs | Output | Notes |
|---|---|---|---|
| `getChildren` | — | approved children (name, class, roll) | Pending or rejected links show nothing. |
| `getParentHome` | studentId | attendance this month, homework due, latest **published** marks, remarks shown to parents, feed | |
| `getParentMarks` | studentId | published test results only | A test still in review is not listed at all. |
| `getCheckedCopy` | copyId | copy pages with marks and teacher comment | `not_found` unless a teacher approved it. Pages are short-lived signed links. |
| `getAttendanceMonth` | studentId, `YYYY-MM` | one status per day | |
| `sendLeaveNote` | studentId, from, to, reason | — | Goes to the class teacher. *Audited* (`leave_note.send`). |
| `getParentHomework` | studentId | homework with status and feedback | The AI result of work still with the teacher is **not** sent. Work checked by AI carries "checked with AI help". |
| `submitHomework` | submissionId, pages, via (`parent`, `scan_corner` or `teacher_bulk`) | new status | Pages go to private storage. The quality gate runs again on the server, and a bad photo never reaches the AI. The check runs in the job queue and its cost goes to `ai_usage`. *Audited* (`homework.submit`). Confident and complete work is `checked`; anything else is `needs_teacher`. |
| `getParentRemarks` | studentId | remarks with `visibleToParent` set | Hidden remarks are never sent. |
| `getParentSports` | studentId | sports entries | |
| `getParentMeetings` | studentId | own requests, and teachers who may be asked | |
| `requestMeeting` | studentId, teacherId, reason, slot | — | The teacher is told. *Audited* (`meeting.request`). |
| `getParentSettings` | — | language, alert channels, consents | |
| `updateAlertChannels` | channels | — | In-app alerts stay on. WhatsApp needs its own consent, recorded with time. *Audited* (`settings.alert_channels`, and `consent.whatsapp.give` / `consent.whatsapp.withdraw`). |
| `createDataRequest` | `export` or `withdraw` | request id and status | Tracked, and answered within 30 days. *Audited* (`data_export.request` / `consent.withdraw`). |

## Teacher (`index.ts`, `teacher.ts`): own groups only

**Daily work**

| Function | Inputs | Output | Notes |
|---|---|---|---|
| `getTeacherToday` | — | cards: attendance to take, homework to look at, tests to review, requests | |
| `getMyClasses` | — | own groups, class-teacher groups first | |
| `getRoster` | groupId | students by roll number | Teacher (own group) or admin. |
| `getAttendanceDay` | groupId, date, period (subject, or none for the whole-day register) | roster with saved marks; for a period, also what the register says; the periods this teacher may take | Register: class teacher only. A subject period: that subject's teacher in that class. A coaching batch has only its register. No future dates. |
| `saveAttendance` | groupId, date, `{ studentId: present/absent/late }`, period | absent count, parents alerted | Saved once for the class and period; a period never changes the day's count (the register does). Register: *alerts parent* for absent or late. Period: *alerts parent* (`absent_subject`) only if absent from that class while the register does not say absent for the day; no alert for late. Saving again never repeats an alert. *Audited* (`attendance.save`, with the subject). BACKEND: `attendance` needs a nullable `subject_id`, unique on (student, date, subject). |
| `addRemark` | studentId, type, category, text, visibleToParent | — | The parent sees it only if visible. *Audited*. |
| `addSportsEntry` | studentId, event, result, date, certificate | — | *Audited*. |
| `getTeacherMeetings` / `answerMeeting` | meetingId, confirmed or declined, reply | — | The parent is told. *Audited* (`meeting.accept` / `meeting.decline`). |
| `getMyStudents` / `getStudentProfile` | studentId | school information only | No photo, address, religion, caste or Aadhaar. |

**Homework**

| Function | Inputs | Output | Notes |
|---|---|---|---|
| `getTeacherHomework` | — | own homework with counts | |
| `postHomework` | group, subject, title, instructions, due, grace, max marks, check mode | — | Only for a subject they teach in that group. Parents are told. *Audited*. |
| `getHomeworkCheck` | assignmentId | every student's submission, AI result, "please look" flags | The poster or the class teacher. A possible-copy flag is shown to the teacher only. |
| `acceptHomework` | submissionId, optional override (marks, feedback) | — | *Audited* (`homework.accept`, or `homework.override` when the teacher changed it; overrides feed the accuracy report). |
| `askRedo` | submissionId, note | — | A calm note to the parent. *Audited*. |
| `excuseHomework` | submissionId, reason | — | Cancels the not-done alert. If the alert was already sent, the parent gets a short correction. *Audited*. |
| `reopenSubmission` | submissionId | — | Undoes an accept or excuse. *Audited*. |
| `sendNotDoneAlerts` | assignmentId | sent, waiting (quiet hours), skipped | On the server a scheduled job does this. The rules: at most one per homework per child; a weekly cap, then one weekly summary; the class teacher is told about repeated misses. |

**Tests (AI only suggests)**

| Function | Inputs | Output | Notes |
|---|---|---|---|
| `getTeacherTests` / `getTestDetail` | testId | tests and class list | |
| `createTest` | group, subject, title, date, questions with marks | testId | *Audited*. |
| `addTestCopies` | testId, one upload per student | — | Private storage. Blurry pages are kept but flagged. *Audited* (`test.copies_add`). |
| `runTestAiCheck` | testId | checked, sent to teacher, cost | Runs in the queue and logs its cost. At the monthly cap, copies still arrive, marked for the teacher, and the admin is told. Parents see nothing. *Audited* (`test.ai_check`). |
| `getTestReview` | testId | copies with AI suggestions, "please check" first | |
| `approveTestCopy` | copyId, final marks per question, comment | — | Writes the teacher's review **separately** from the AI result. Only now can the parent see the copy and marks. *Alerts parent*. *Audited* (`test.approve`). |
| `approveConfidentCopies` | testId | count | Each copy is *Audited* (`test.approve_confident`). |
| `reopenTestCopy` | copyId | — | The parent stops seeing it until it is approved again. *Audited*. |
| `publishManualMarks` | test details and typed marks | — | No AI involved, so published at once. *Audited* (`marks.publish_manual`). |

**Parent requests** (class teacher for their own class, admin for all)

| Function | Inputs | Output | Notes |
|---|---|---|---|
| `getParentRequests` | — | pending links, with whether the typed admission number matches | |
| `decideParentRequest` | linkId, approve or reject, reason | — | The parent is told. *Audited* (`parent_link.approve` / `parent_link.reject`). |

## Admin (`admin.ts`, `index.ts`): own organisation only

| Function | Inputs | Output | Notes |
|---|---|---|---|
| `getAdminDashboard` | — | counts, % parents joined, copies checked this month, AI cost against the cap, "needs you" items, last 5 audit entries | |
| `getAdminStudents` | — | students with class and parent status (`linked`, `pending` or `none`) | |
| `previewStudentImport` | CSV text, create missing classes? | ready rows, problem rows with reasons, already in system, missing classes | Saves nothing. |
| `importStudents` | CSV text, create missing classes? | added, classes created, skipped | **Checks the file again** and imports all good rows together, or nothing. Admission numbers already in the system are skipped, never duplicated. *Audited* (`students.import`). |
| `getAdminTeachers` | — | teachers with what they teach | Phone numbers are not in the list. |
| `inviteTeacher` | name, phone, title | — | Sends an invite (OTP join). Refuses a duplicate phone. *Audited*. |
| `assignTeacher` / `unassignTeacher` | teacher, group, subject | — | One teacher per class and subject; assigning replaces the old one. *Audited*. |
| `setClassTeacher` | group, teacher or none | — | The class teacher approves parents. *Audited*. |
| `getAdminGroups` / `createGroup` | name, class level, schedule (batches) | — | Sections ("8 C") or batches. Names are unique. *Audited*. |
| `updateBranding` | name, city, theme, logo (PNG, JPEG or WebP only) | — | Never SVG. The server checks the file's first bytes. *Audited* (`branding.change`). |
| `getAlertSettings` / `updateAlertSettings` | reminder hours, grace, weekly cap, misses before telling the teacher, quiet hours, channels | — | In-app alerts can't be turned off. *Audited* (`settings.alerts`). |
| `getAdminReports` | — | parents joined by class, homework done by class, AI usage (checks, cost per check, cap %, share sent to teachers, by month) | |
| `getAuditLog` | — | entries, newest first | Read-only. No call can edit or delete an entry. |
| `getParentLetter` | — | org name, join code | For the printable letter. |

## Not built yet (later weeks)

- **Platform admin** (us): organisations, usage and cost across customers, logged support access.
- Admin screens for **data export and delete requests** (week 5). The parent side already exists (`createDataRequest`).
- **WhatsApp and SMS** sending (week 5, provider to be chosen). The switches exist and show "not connected yet".
- **Demo-request form** on the website: today it only shows a thank-you. Later it goes to our own `/api/demo-request`, rate-limited and stored.

## Audit action codes used today

- **Sign-in and joining:** `consent.give`, `parent_link.request`, `parent_link.approve`, `parent_link.reject`
- **Parent:** `homework.submit`, `leave_note.send`, `meeting.request`, `settings.alert_channels`, `consent.whatsapp.give`, `consent.whatsapp.withdraw`, `data_export.request`, `consent.withdraw`
- **Teacher, daily:** `attendance.save`, `remark.add`, `sports.add`, `meeting.accept`, `meeting.decline`
- **Teacher, homework:** `homework.post`, `homework.accept`, `homework.override`, `homework.redo`, `homework.excuse`, `homework.reopen`, `homework.alerts`
- **Teacher, tests:** `test.create`, `test.copies_add`, `test.ai_check`, `test.approve`, `test.approve_confident`, `test.reopen`, `marks.publish_manual`
- **Admin:** `students.import`, `teacher.invite`, `teacher.assign`, `teacher.unassign`, `group.create`, `group.class_teacher`, `branding.change`, `settings.alerts`

Each code has a readable label in both languages under `admin.audit.actions` in `messages/en.json` and `messages/hi.json`. There the dots become underscores, so `test.approve` is the key `test_approve`.
