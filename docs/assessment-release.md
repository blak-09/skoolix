# Skoolix assessment upgrade · local release review

This candidate is for local review. No production schema, grants, account settings, provider configuration, paid subscriptions or deployment changes are included. Student access stays within the approved parent account.

## Baseline and design review

The application uses Next.js App Router, React, next-intl, PostgreSQL with Supabase Auth and private file access. The live routes are under src/app/(live). Older role URLs resolve through the role router. The active data path uses the signed-in viewer, active school membership and database policies. The database migrations include checking, teacher release, restricted access to answer keys, class records and meeting requests. No new migration is required for this candidate.

The existing homework and exam screens already used separate teacher actions, PDF conversion and file permissions. They lacked a consistent teacher preview, a printable paper, a cross-assessment report and a visible path back from a mark to a practice question. The earlier marketing preview was scroll-driven and did not let visitors compare the two release flows.

Public pages reviewed for workflow inspiration included [SmartLearners](https://www.smartlearners.ai/) for class follow-up, [Vidhya](https://vidhya.ai/) for teacher checking, [CheckMate](https://aicheckmate.in/) for the paper-to-report journey and [Saraswati](https://mysaraswati.in/) for review of uncertain answers. No competitor artwork, student samples or customer claims are used.

## Review guide

1. Open the homepage. Switch between Homework and Exam, inspect the incorrect answer, edit its mark and approve. The exam still requires publication. Reset the demo. Use the existing scroll-through notebook to see where family access starts.
2. In Teacher, create homework. Enter instructions, a chapter or reference, questions, topics, difficulty, answers, marks and a deadline. These are stored in the existing instructions column and validated answer-key JSON. Families only receive public assignment information and released feedback.
3. For an exam, select its type, duration, date and per-question criteria. Enter question text on every line for printing. The question-paper print view hides the answers and roster. Check the PDF preview before distributing it.
4. Select an individual learner and add a photo or PDF. Confirm the learner, page order and orientation. Crop edges if necessary or restore originals. Batch upload accepts one file per learner, up to 20 files, each at most 4 MiB and up to six PDF pages. A roll number in the filename is only a suggestion. Confirm each mapping. Compare identical uploads. Check the roster if a connection fails after sending.
5. Open the original next to the key. Zoom, scroll and change pages. Try private checking only on supported Chrome installations. Never download a model automatically. An uncertain result requires manual review. Question comments and corrected readings are included in approved feedback, with a combined limit of 1,000 characters. The image is never changed by an inferred answer location.
6. Approve homework and check the parent Homework and Marks views. For exams verify that approval alone keeps results private, then publish. Open Student practice under Marks for the linked child's lower-scoring questions.
7. In Teacher, open View academic progress. In School Admin, open School reports. Filter by date, assessment, class, subject, learner or status. Export CSV, Excel XML or print to PDF. Counts use the current roster and the latest attempt per task. The report includes dates from 90 days ago onward and displays a warning if limited to 5,000 rows. Published scores are weighted by available marks. Open an individual assignment to inspect question totals and score bands.
8. In Platform, check the recorded server AI usage by mode, token count and estimated rupee cost. Local inference has no server usage record. No billing integration is enabled.

## Local verification

The release patch targets e5cc4ec. The isolated Next.js build used local substitute fonts and omitted icon assets. It passed type checking and generated 39 pages. No live accounts, outbound email or cloud inference were used.

- The full local unit and database run passed 309 of 311 tests. The isolation timeout and date-sensitive attendance case both passed in a 39-test rerun after fixing the fixture clock.
- The local backend browser run passed 20 of 21 cases. A selector also matched hidden print content. After narrowing it to the visible report, the four selected browser workflows passed, including the previously failing case.
- Desktop and mobile checks covered the demo request form and keyboard operation of the homework and exam controls. Browser tests used a synthetic application harness. Database policy tests ran separately.

- Light and dark theme accessibility checks passed on desktop and mobile after fixing contrast during palette changes, including offscreen sections.

## Boundaries and remaining work

- Private Chrome model availability depends on device support. Question drafting and extraction from a teacher paper require the local model. Generated material needs human verification. Printed synthetic examples cannot establish handwriting accuracy or reliability by board, grade or language.
- The production checker does not send student work to cloud Gemini. The separate synthetic CLI produces private timestamped reports in .data/gemini-reports. Offline preparation and live results are kept separate. Never use a key exposed in chat.
- Rubrics and comments support manual step-level review. Structured per-step awards, formal alternate-answer scoring, negative marks, persistent teacher annotations with coordinates and a version-by-version review history remain outside this candidate. Existing grade constraints reject negative scores.
- Assignment creation is immediate. Future assignment scheduling, formal resubmission states and durable resumable upload jobs need additional backend work. File matching uses a roll-number filename or a teacher selection, without identity inference from handwriting.
- This release groups existing results and highlights questions for practice. Adaptive exercises, longitudinal chapter mastery and automatic misconception classification are pending. Subject and class rollups use display names, so identically named sections or subjects can combine.
- Existing school administration and platform account controls remain. Subscription provisioning, paid plans, institution-level entitlement management and expanded system error monitoring are not implemented. Some older marketing content and additional localized copy still require editorial review.
- Production release requires owner approval of the final files. Before deploying, run the full production build with the normal fonts and icons, then test authorized synthetic accounts in the target environment. Do not seed or import live student records for testing.
