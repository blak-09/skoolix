/**
 * Builds the whole fake database: "Sunrise Public School, New Delhi" or the
 * coaching variant "Sunrise Study Centre". The same seed always gives the same data.
 * Dates are relative to `today`, so the demo always looks current.
 */
import type {
  AttendanceRecord,
  AuditEntry,
  DemoDb,
  Group,
  HomeworkAssignment,
  HomeworkStatus,
  HomeworkSubmission,
  MeetingRequest,
  Notification,
  OrgType,
  Parent,
  ParentLink,
  Remark,
  SportsEntry,
  Student,
  SubjectId,
  Teacher,
  TeacherAssignment,
  Test,
  TestCopy,
} from "@/lib/api/types";
import {
  ADULT_FIRST,
  ATTENTION_REMARKS,
  bankFor,
  FIRST_NAMES_BOYS,
  FIRST_NAMES_GIRLS,
  POSITIVE_REMARKS,
  SPORTS_EVENTS,
  SURNAMES,
  toQuestions,
} from "./content";
import { makeAttempt } from "./sheets";
import { addDays, atTime, createRng, isSchoolDay, isoDay } from "./rng";

import { DEMO, DB_VERSION, PRIVACY_NOTICE_VERSION, sumMarks } from "./ids";
export { DEMO, DB_VERSION, PRIVACY_NOTICE_VERSION, sumMarks } from "./ids";

const SUBJECTS: SubjectId[] = ["maths", "science", "english", "hindi", "social"];
/** Classes 11 and 12: the science stream. */
const SENIOR_SUBJECTS: SubjectId[] = ["maths", "physics", "chemistry", "biology", "english"];
const subjectsFor = (classLevel: number) => (classLevel > 10 ? SENIOR_SUBJECTS : SUBJECTS);
const STYLES = ["neat", "neat", "cursive", "cursive", "rough"] as const;


export function createDemoDb(opts: { orgType?: OrgType; today?: Date; seed?: number } = {}): DemoDb {
  const orgType = opts.orgType ?? "school";
  const today = opts.today ?? new Date();
  const rng = createRng(opts.seed ?? 20261214);
  // Classes 11 and 12 draw from their own stream, so adding them left classes 6–10 unchanged.
  const seniorRng = createRng((opts.seed ?? 20261214) + 1112);
  const now = today.toISOString();
  const dayAgo = (n: number) => addDays(today, -n);

  /* ---------- organisation and groups ---------- */
  const org: DemoDb["org"] =
    orgType === "school"
      ? { id: DEMO.orgId, type: "school", name: "Sunrise Public School", city: "New Delhi", initials: "SP", joinCode: "SUNRSE", themeId: "skoolix", academicYear: academicYearOf(today) }
      : { id: DEMO.orgId, type: "coaching", name: "Sunrise Study Centre", city: "New Delhi", initials: "SS", joinCode: "SUNSTD", themeId: "skoolix", academicYear: academicYearOf(today) };

  const groups: Group[] =
    orgType === "school"
      ? [
          ...[6, 7, 8, 9, 10].flatMap((lv) =>
            ["A", "B"].map((sec) => ({ id: `g-${lv}${sec.toLowerCase()}`, orgId: org.id, kind: "section" as const, name: `${lv} ${sec}`, classLevel: lv, classTeacherId: null })),
          ),
          ...[11, 12].map((lv) => ({ id: `g-${lv}a`, orgId: org.id, kind: "section" as const, name: `${lv} A`, classLevel: lv, classTeacherId: null })),
        ]
      : [
          { id: "g-8m", name: "Class 8 Maths · Evening", classLevel: 8, schedule: "Mon, Wed, Fri · 5–7 PM" },
          { id: "g-9s", name: "Class 9 Science · Morning", classLevel: 9, schedule: "Tue, Thu, Sat · 7–9 AM" },
          { id: "g-10m", name: "Class 10 Maths · Weekend", classLevel: 10, schedule: "Sat, Sun · 10 AM–1 PM" },
          { id: "g-10s", name: "Class 10 Science · Evening", classLevel: 10, schedule: "Mon, Wed, Fri · 7–9 PM" },
          { id: "g-7m", name: "Class 7 Maths · Evening", classLevel: 7, schedule: "Tue, Thu · 5–7 PM" },
          { id: "g-6f", name: "Class 6 Foundation", classLevel: 6, schedule: "Mon to Fri · 4–5 PM" },
        ].map((b) => ({ ...b, orgId: org.id, kind: "batch" as const, classTeacherId: null }));

  const seniorIds = new Set(groups.filter((g) => g.classLevel > 10).map((g) => g.id));
  /** The random stream for a class: its own for classes 11 and 12. */
  const rngFor = (groupId: string) => (seniorIds.has(groupId) ? seniorRng : rng);

  /* ---------- people ---------- */
  const admins: DemoDb["admins"] = [
    orgType === "school"
      ? { id: DEMO.adminId, orgId: org.id, name: "Rakesh Sharma", title: "Mr", position: "Principal" }
      : { id: DEMO.adminId, orgId: org.id, name: "Sunil Arora", title: "Mr", position: "Owner" },
  ];

  const teacherCount = orgType === "school" ? 24 : 8;
  const teachers: Teacher[] = [{ id: DEMO.teacherId, orgId: org.id, name: "Meena Verma", phone: "98100 12345", title: "Ms", status: "active" }];
  const usedAdult = new Set(["Meena Verma"]);
  while (teachers.length < teacherCount) {
    const first = rng.pick(ADULT_FIRST);
    const name = `${first} ${rng.pick(SURNAMES)}`;
    if (usedAdult.has(name)) continue;
    usedAdult.add(name);
    const female = ["Asha", "Sunita", "Neha", "Priya", "Ritu", "Kavita", "Anita", "Meena", "Rekha", "Shalini", "Geeta", "Lata", "Seema", "Usha"].includes(first);
    teachers.push({
      id: `t-${teachers.length + 1}`,
      orgId: org.id,
      name,
      phone: `9${rng.int(7, 9)}${rng.int(100, 999)} ${rng.int(10000, 99999)}`,
      title: female ? "Ms" : "Mr",
      status: teachers.length === teacherCount - 1 ? "invited" : "active",
    });
  }

  // Class teachers and subject assignments.
  const assignments: TeacherAssignment[] = [];
  const meenaGroup = orgType === "school" ? "g-8b" : "g-8m";
  groups.forEach((g, i) => {
    g.classTeacherId = g.id === meenaGroup ? DEMO.teacherId : teachers[(i + 1) % teachers.length].id;
  });
  if (orgType === "school") {
    for (const g of groups) {
      subjectsFor(g.classLevel).forEach((sub, si) => {
        const t = sub === "maths" && ["g-8a", "g-8b", "g-9a", "g-11a", "g-12a"].includes(g.id) ? DEMO.teacherId : teachers[1 + ((g.classLevel * 5 + si) % (teachers.length - 1))].id;
        assignments.push({ teacherId: t, groupId: g.id, subjectId: sub });
      });
    }
  } else {
    for (const g of groups) {
      const sub: SubjectId = g.name.includes("Science") ? "science" : "maths";
      assignments.push({ teacherId: g.id === meenaGroup || g.id === "g-10m" ? DEMO.teacherId : teachers[1 + (groups.indexOf(g) % (teachers.length - 1))].id, groupId: g.id, subjectId: sub });
    }
  }

  // Students: 8 per group. The demo children are fixed.
  const students: Student[] = [];
  const usedNames = new Set<string>();
  let admission = orgType === "school" ? 1001 : 201;
  for (const g of groups) {
    const R = rngFor(g.id);
    for (let r = 1; r <= 8; r++) {
      let name: string;
      do {
        name = `${R.pick(R.chance(0.5) ? FIRST_NAMES_GIRLS : FIRST_NAMES_BOYS)} ${R.pick(SURNAMES)}`;
      } while (usedNames.has(name));
      usedNames.add(name);
      students.push({ id: `s-${g.id.slice(2)}-${r}`, orgId: org.id, groupId: g.id, name, admissionNo: `${orgType === "school" ? "S" : "B"}-${admission++}`, rollNo: r, status: "active" });
    }
  }
  const aaravGroup = meenaGroup;
  const iraGroup = orgType === "school" ? "g-6a" : "g-6f";
  replaceStudent(students, aaravGroup, 1, { id: DEMO.childIds[0], name: "Aarav Gupta" });
  replaceStudent(students, iraGroup, 2, { id: DEMO.childIds[1], name: "Ira Gupta" });

  /* ---------- parents and links ---------- */
  const parents: Parent[] = [{ id: DEMO.parentId, orgId: org.id, name: "Asha Gupta", phone: "98111 22233", locale: "en", channels: { inApp: true, whatsapp: true, sms: false, email: false } }];
  const links: ParentLink[] = [
    { id: "l-asha-aarav", parentId: DEMO.parentId, studentId: DEMO.childIds[0], relationship: "mother", status: "approved", requestedAt: atTime(dayAgo(60), 19), admissionNoEntered: findStudent(students, DEMO.childIds[0]).admissionNo, decidedBy: DEMO.teacherId, decidedAt: atTime(dayAgo(59), 9) },
    { id: "l-asha-ira", parentId: DEMO.parentId, studentId: DEMO.childIds[1], relationship: "mother", status: "approved", requestedAt: atTime(dayAgo(60), 19, 5), admissionNoEntered: findStudent(students, DEMO.childIds[1]).admissionNo, decidedBy: DEMO.adminId, decidedAt: atTime(dayAgo(59), 10) },
  ];
  let pendingInMeena = 0;
  for (const s of students) {
    if (DEMO.childIds.includes(s.id as (typeof DEMO.childIds)[number])) continue;
    const R = rngFor(s.groupId);
    const surname = s.name.split(" ")[1];
    const roll = R.next();
    if (roll < 0.18) continue; // parent has not joined yet
    const pid = `p-${s.id.slice(2)}`;
    const rel = R.chance(0.6) ? "mother" : "father";
    parents.push({ id: pid, orgId: org.id, name: `${R.pick(ADULT_FIRST)} ${surname}`, phone: `9${R.int(7, 9)}${R.int(100, 999)} ${R.int(10000, 99999)}`, locale: R.chance(0.35) ? "hi" : "en", channels: { inApp: true, whatsapp: R.chance(0.6), sms: false, email: false } });
    const pending = (s.groupId === meenaGroup && pendingInMeena < 3) || roll > 0.95;
    if (s.groupId === meenaGroup && pending) pendingInMeena++;
    links.push({
      id: `l-${s.id.slice(2)}`,
      parentId: pid,
      studentId: s.id,
      relationship: rel,
      status: pending ? "pending" : "approved",
      requestedAt: atTime(dayAgo(pending ? R.int(0, 3) : R.int(20, 70)), R.int(8, 21)),
      // One request has a typo in the admission number, to show the mismatch warning.
      admissionNoEntered: pending && pendingInMeena === 2 ? s.admissionNo.replace(/\d$/, (d) => String((Number(d) + 1) % 10)) : s.admissionNo,
      ...(pending ? {} : { decidedBy: R.chance(0.5) ? DEMO.adminId : findGroup(groups, s.groupId).classTeacherId!, decidedAt: atTime(dayAgo(R.int(5, 19)), 10) }),
    });
  }
  const consents: DemoDb["consents"] = [
    { parentId: DEMO.parentId, scope: "privacy_notice", noticeVersion: PRIVACY_NOTICE_VERSION, accepted: true, at: atTime(dayAgo(60), 19) },
    { parentId: DEMO.parentId, scope: "ai_checking", noticeVersion: PRIVACY_NOTICE_VERSION, accepted: true, at: atTime(dayAgo(60), 19) },
    { parentId: DEMO.parentId, scope: "whatsapp_alerts", noticeVersion: PRIVACY_NOTICE_VERSION, accepted: false, at: atTime(dayAgo(60), 19) },
  ];

  /* ---------- attendance: the last 30 days (today is not marked yet) ---------- */
  const attendance: AttendanceRecord[] = [];
  for (let back = 30; back >= 1; back--) {
    const d = dayAgo(back);
    if (!isSchoolDay(d)) continue;
    for (const s of students) {
      const r = rngFor(s.groupId).next();
      const isAarav = s.id === DEMO.childIds[0];
      // Aarav is absent twice and late once, so the parent screens have something to show.
      const status = isAarav && (back === 3 || back === 12) ? "absent" : isAarav && back === 6 ? "late" : r < 0.05 ? "absent" : r < 0.08 ? "late" : "present";
      attendance.push({ studentId: s.id, date: isoDay(d), status, markedBy: findGroup(groups, s.groupId).classTeacherId! });
    }
  }

  /* ---------- homework ---------- */
  const homework: HomeworkAssignment[] = [];
  const submissions: HomeworkSubmission[] = [];
  const studentSkill = new Map(students.map((s) => [s.id, 0.55 + rngFor(s.groupId).next() * 0.4]));
  studentSkill.set(DEMO.childIds[0], 0.78);
  const studentStyle = new Map(students.map((s) => [s.id, rngFor(s.groupId).pick(STYLES)]));
  studentStyle.set(DEMO.childIds[0], "neat");

  for (const g of groups) {
    const R = rngFor(g.id);
    const subs: SubjectId[] = orgType === "school" ? (g.classLevel > 10 ? ["maths", "physics"] : ["maths", "science"]) : [assignments.find((a) => a.groupId === g.id)!.subjectId];
    for (const sub of subs) {
      const sets = bankFor(sub, g.classLevel);
      const teacherId = assignments.find((a) => a.groupId === g.id && a.subjectId === sub)?.teacherId ?? teachers[0].id;
      // Days ago each homework was set; negative due means it is still open.
      const plan = sub === "maths" ? [9, 7, 5, 3, 1, 0] : [8, 4, 2, 0];
      plan.forEach((ago, idx) => {
        const set = sets[idx % sets.length];
        const qs = set.questions.slice(0, 5);
        const created = dayAgo(ago);
        const due = addDays(created, ago === 0 ? 1 : 1);
        const id = `hw-${g.id.slice(2)}-${sub}-${idx}`;
        const open = new Date(atTime(due, 8)) > today;
        homework.push({
          id,
          groupId: g.id,
          subjectId: sub,
          title: idx < sets.length ? set.title : `${set.title} (practice ${Math.floor(idx / sets.length) + 1})`,
          instructions: sub === "maths" ? "Solve in your notebook and show your working. Upload a clear photo of each page." : "Write short answers in your notebook. Upload a clear photo.",
          createdBy: teacherId,
          createdAt: atTime(created, 13),
          dueAt: atTime(due, 8),
          graceMinutes: 60,
          maxMarks: qs.reduce((s, q) => s + q.marks, 0),
          checkMode: "ai_auto",
          hasWorksheet: idx % 3 === 0,
          questions: toQuestions(qs),
        });

        for (const st of students.filter((x) => x.groupId === g.id)) {
          let status: HomeworkStatus;
          const r = R.next();
          if (open) status = r < 0.45 ? "not_submitted" : r < 0.55 ? "checking" : r < 0.62 ? "needs_teacher" : "checked";
          else status = r < 0.07 ? "not_submitted" : r < 0.1 ? "excused" : r < 0.18 ? "needs_teacher" : r < 0.23 ? "late" : "checked";
          // Fixed stories for the demo child: one open item to upload, one not done, the rest checked.
          if (st.id === DEMO.childIds[0]) {
            if (open && sub === "maths") status = "not_submitted";
            else if (open) status = "checked";
            else if (sub === "science" && idx === 1) status = "not_submitted";
            else if (sub === "maths" && idx === 2) status = "needs_teacher";
            else status = "checked";
          }
          const subm: HomeworkSubmission = { id: `sub-${id}-${st.rollNo}`, assignmentId: id, studentId: st.id, status, attemptNo: 1, pages: [] };
          if (status !== "not_submitted" && status !== "excused") {
            const style = studentStyle.get(st.id)!;
            const { page, ai } = makeAttempt({
              rng: R,
              id: subm.id,
              questions: qs,
              skill: studentSkill.get(st.id)!,
              style: status === "needs_teacher" && style !== "rough" ? "rough" : style,
              header: `${st.name.split(" ")[0]} · ${g.name}`,
              checkedAt: atTime(created, 20),
              skipLast: R.chance(0.08) ? 1 : 0,
            });
            subm.pages = [page];
            subm.submittedAt = atTime(status === "late" ? due : created, status === "late" ? 10 : R.int(16, 21), R.int(0, 59));
            subm.submittedVia = R.pick(["parent", "parent", "parent", "scan_corner", "teacher_bulk"] as const);
            if (status === "checked" || status === "late" || status === "needs_teacher") {
              subm.ai = { ...ai, ...(status === "needs_teacher" ? { confidence: Math.min(ai.confidence, 0.72), flagReason: "low_confidence" as const } : {}) };
            }
            if (status === "checked" || status === "late") {
              const wrong = ai.questions.find((q) => q.verdict !== "correct");
              subm.result = {
                marks: ai.total,
                max: ai.max,
                feedback: wrong ? `Q${wrong.qNo}: ${wrong.feedback}` : "All correct. Well done!",
                source: "ai",
                by: teacherId,
                at: atTime(created, 20),
              };
            }
          }
          if (status === "excused") subm.excuseReason = "Unwell (note from parent)";
          if (status === "not_submitted" && !open) subm.notDoneAlertSent = true;
          submissions.push(subm);
        }
      });
    }
  }
  // A quiet "possible copy" signal in Meena's group, for the teacher only.
  const copyPair = submissions.filter((s) => s.assignmentId === `hw-${meenaGroup.slice(2)}-maths-3` && s.pages.length && s.studentId !== DEMO.childIds[0]).slice(0, 2);
  if (copyPair.length === 2) {
    copyPair[1].pages = copyPair[0].pages.map((p) => ({ ...p, id: `${copyPair[1].id}-p1`, header: copyPair[1].pages[0].header }));
    copyPair[1].ai = copyPair[0].ai && { ...copyPair[0].ai, flagReason: "possible_copy" };
    copyPair[1].status = "needs_teacher";
    delete copyPair[1].result;
    copyPair[1].possibleCopyOf = copyPair[0].id;
  }

  /* ---------- tests ---------- */
  const tests: Test[] = [];
  const copies: TestCopy[] = [];
  for (const g of groups) {
    const R = rngFor(g.id);
    const subs: SubjectId[] = orgType === "school" ? subjectsFor(g.classLevel) : [assignments.find((a) => a.groupId === g.id)!.subjectId];
    for (const sub of subs) {
      const sets = bankFor(sub, g.classLevel);
      const teacherId = assignments.find((a) => a.groupId === g.id && a.subjectId === sub)?.teacherId ?? teachers[0].id;
      const rounds = [
        { ago: 62, title: "Unit test 1", status: "published" as const },
        { ago: 26, title: "Unit test 2", status: "published" as const },
      ];
      if (g.id === meenaGroup && sub === "maths") rounds.push({ ago: 2, title: "Unit test 3", status: "in_review" as const } as never);
      rounds.forEach((round, ri) => {
        const set = sets[(ri + 1) % sets.length];
        const qs = set.questions.slice(0, 5);
        const id = `test-${g.id.slice(2)}-${sub}-${ri + 1}`;
        const total = qs.reduce((s, q) => s + q.marks, 0);
        tests.push({ id, groupId: g.id, subjectId: sub, title: `${round.title}: ${set.title}`, date: isoDay(dayAgo(round.ago)), questions: toQuestions(qs), totalMarks: total, createdBy: teacherId, status: round.status });
        for (const st of students.filter((x) => x.groupId === g.id)) {
          const style = studentStyle.get(st.id)!;
          const { page, ai } = makeAttempt({
            rng: R,
            id: `${id}-${st.rollNo}`,
            questions: qs,
            skill: Math.min(0.97, studentSkill.get(st.id)! + ri * 0.04),
            style,
            header: `${st.name} · Roll ${st.rollNo}`,
            checkedAt: atTime(dayAgo(round.ago - 1), 18),
            model: "vision-large (sample)",
          });
          const copy: TestCopy = { id: `copy-${id}-${st.rollNo}`, testId: id, studentId: st.id, pages: [page], ai: { ...ai, costPaise: ai.costPaise * 3 }, status: "ai_done" };
          if (round.status === "published") {
            const marks = Object.fromEntries(ai.questions.map((q) => [q.qNo, q.marks]));
            // Teachers sometimes change a mark: that is the point of review.
            if (R.chance(0.15)) {
              const q = ai.questions.find((x) => x.verdict === "partial" || x.verdict === "wrong");
              if (q) marks[q.qNo] = Math.min(q.max, q.marks + 1);
            }
            copy.review = { marks, comment: R.pick(["Good effort. Revise the steps.", "Well done. Keep practising.", "Careful with signs.", "Neat work."]), approvedBy: teacherId, approvedAt: atTime(dayAgo(round.ago - 2), 17) };
            copy.status = "approved";
          }
          copies.push(copy);
        }
      });
    }
  }

  /* ---------- remarks, sports, meetings ---------- */
  const remarks: Remark[] = [];
  for (const s of students) {
    const R = rngFor(s.groupId);
    const n = s.id === DEMO.childIds[0] ? 4 : R.int(0, 2);
    for (let i = 0; i < n; i++) {
      const positive = s.id === DEMO.childIds[0] ? i !== 1 : R.chance(0.7);
      remarks.push({
        id: `r-${s.id.slice(2)}-${i}`,
        studentId: s.id,
        teacherId: findGroup(groups, s.groupId).classTeacherId!,
        type: positive ? "positive" : "attention",
        category: R.chance(0.6) ? "academic" : "behaviour",
        text: positive ? R.pick(POSITIVE_REMARKS) : R.pick(ATTENTION_REMARKS),
        date: isoDay(dayAgo(R.int(1, 28))),
        visibleToParent: s.id === DEMO.childIds[0] ? true : R.chance(0.85),
      });
    }
  }
  const sports: SportsEntry[] = [];
  for (const s of rng.shuffle(students.filter((x) => !seniorIds.has(x.groupId))).slice(0, 22)) {
    const [event, result] = rng.pick(SPORTS_EVENTS);
    sports.push({ id: `sp-${s.id.slice(2)}`, studentId: s.id, event, result, date: isoDay(dayAgo(rng.int(3, 80))), hasCertificate: rng.chance(0.6) });
  }
  sports.push({ id: "sp-aarav", studentId: DEMO.childIds[0], event: "Inter-house kho-kho", result: "Winners", date: isoDay(dayAgo(9)), hasCertificate: true });

  const meetings: MeetingRequest[] = [
    { id: "m-1", studentId: DEMO.childIds[0], parentId: DEMO.parentId, teacherId: DEMO.teacherId, reason: "Would like to discuss maths practice at home.", preferredSlot: "Saturday, 10–11 AM", status: "confirmed", reply: "Saturday 10:30 AM in the staff room works. See you then.", createdAt: atTime(dayAgo(4), 20) },
  ];
  students
    .filter((s) => s.groupId === meenaGroup && s.id !== DEMO.childIds[0] && links.some((l) => l.studentId === s.id && l.status === "approved"))
    .slice(0, 2)
    .forEach((s, i) => {
    const link = links.find((l) => l.studentId === s.id && l.status === "approved")!;
    meetings.push({ id: `m-${i + 2}`, studentId: s.id, parentId: link.parentId, teacherId: DEMO.teacherId, reason: i === 0 ? "Worried about recent test marks." : "Child finds homework too long.", preferredSlot: i === 0 ? "Any weekday after 1 PM" : "Friday morning", status: "waiting", createdAt: atTime(dayAgo(1), 18 + i) });
  });

  /* ---------- notifications for the demo parent and teacher ---------- */
  const notifications: Notification[] = [];
  const push = (n: Omit<Notification, "id" | "read">, read = true) => notifications.push({ ...n, id: `n-${notifications.length + 1}`, read });
  for (const childId of DEMO.childIds) {
    for (const a of attendance.filter((x) => x.studentId === childId && x.status !== "present" && new Date(x.date) > dayAgo(15))) {
      push({ parentId: DEMO.parentId, studentId: childId, kind: a.status === "absent" ? "absent" : "late", params: { date: a.date }, createdAt: `${a.date}T04:30:00.000Z`, href: "/parent/attendance" }, true);
    }
    const child = findStudent(students, childId);
    for (const hw of homework.filter((h) => h.groupId === child.groupId && new Date(h.createdAt) > dayAgo(6))) {
      push({ parentId: DEMO.parentId, studentId: childId, kind: "homework_new", params: { subject: hw.subjectId, title: hw.title }, createdAt: hw.createdAt, href: "/parent/homework" }, new Date(hw.createdAt) < dayAgo(1));
    }
    for (const sm of submissions.filter((x) => x.studentId === childId && x.result)) {
      const hw = homework.find((h) => h.id === sm.assignmentId)!;
      if (new Date(hw.createdAt) < dayAgo(6)) continue;
      push({ parentId: DEMO.parentId, studentId: childId, kind: "homework_checked", params: { subject: hw.subjectId, title: hw.title, marks: sm.result!.marks, max: sm.result!.max }, createdAt: sm.result!.at, href: "/parent/homework" }, new Date(sm.result!.at) < dayAgo(1));
    }
    for (const sm of submissions.filter((x) => x.studentId === childId && x.notDoneAlertSent)) {
      const hw = homework.find((h) => h.id === sm.assignmentId)!;
      push({ parentId: DEMO.parentId, studentId: childId, kind: "homework_not_done", params: { subject: hw.subjectId, title: hw.title }, createdAt: new Date(new Date(hw.dueAt).getTime() + 70 * 60000).toISOString(), href: "/parent/homework" });
    }
    for (const t of tests.filter((x) => x.groupId === child.groupId && x.status === "published" && new Date(x.date) > dayAgo(40))) {
      const c = copies.find((x) => x.testId === t.id && x.studentId === childId)!;
      push({ parentId: DEMO.parentId, studentId: childId, kind: "marks_published", params: { subject: t.subjectId, title: t.title, marks: sumMarks(c), max: t.totalMarks }, createdAt: c.review!.approvedAt, href: "/parent/marks" });
    }
    for (const r of remarks.filter((x) => x.studentId === childId && x.visibleToParent)) {
      push({ parentId: DEMO.parentId, studentId: childId, kind: "remark", params: { type: r.type }, createdAt: `${r.date}T09:00:00.000Z`, href: "/parent/remarks" });
    }
    for (const sp of sports.filter((x) => x.studentId === childId)) {
      push({ parentId: DEMO.parentId, studentId: childId, kind: "sports", params: { event: sp.event, result: sp.result }, createdAt: `${sp.date}T11:00:00.000Z`, href: "/parent/sports" });
    }
  }
  push({ parentId: DEMO.parentId, studentId: DEMO.childIds[0], kind: "meeting", params: { status: "confirmed" }, createdAt: atTime(dayAgo(3), 9), href: "/parent/meetings" });
  for (const m of meetings.filter((x) => x.status === "waiting")) {
    push({ teacherId: DEMO.teacherId, studentId: m.studentId, kind: "meeting", params: { status: "waiting" }, createdAt: m.createdAt, href: "/teacher/meetings" }, false);
  }
  notifications.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  /* ---------- audit log and AI usage ---------- */
  const audit: AuditEntry[] = [];
  const meena = { actorName: "Meena Verma", actorRole: "teacher" as const };
  const principal = { actorName: admins[0].name, actorRole: "admin" as const };
  const events: [typeof meena | typeof principal, string, string, number][] = [
    [principal, "students.import", "80", 70],
    [principal, "branding.change", "Skoolix teal", 68],
    [principal, "teachers.invite", "24", 67],
    [meena, "parent_link.approve", "Asha Gupta → Aarav Gupta", 59],
    [principal, "parent_link.approve", "Asha Gupta → Ira Gupta", 59],
    [meena, "test.approve_confident", "Unit test 2 · 8", 24],
    [meena, "test.approve", "Unit test 2 · Q3: 1 → 2", 24],
    [meena, "attendance.save", `${groups.find((x) => x.id === meenaGroup)!.name} · 1 absent`, 3],
    [meena, "homework.excuse", "Unwell (note from parent)", 2],
    [meena, "remark.add", "Positive, shown to parent", 1],
    [principal, "settings.alerts", "21:00–07:00", 1],
  ];
  events.forEach(([who, action, target, ago], i) => audit.push({ id: `au-${i + 1}`, ...who, action, target, at: atTime(dayAgo(ago), 10 + (i % 7), (i * 7) % 60) }));
  audit.sort((a, b) => b.at.localeCompare(a.at));

  const aiUsage: DemoDb["aiUsage"] = [];
  for (let m = 5; m >= 0; m--) {
    const d = new Date(today.getFullYear(), today.getMonth() - m, 1);
    const checks = orgType === "school" ? 900 + (5 - m) * 520 + rng.int(0, 200) : 300 + (5 - m) * 140;
    const share = m === 0 ? today.getDate() / 30 : 1;
    aiUsage.push({ month: isoDay(d).slice(0, 7), checks: Math.round(checks * share), costPaise: Math.round(checks * share * (8 + rng.next() * 3)), capPaise: orgType === "school" ? 60000 : 25000, sentToTeacher: Math.round(checks * share * (0.07 + rng.next() * 0.04)) });
  }

  return {
    version: DB_VERSION,
    createdAt: now,
    org,
    groups,
    // Physics, chemistry and biology stay teacher-checked until the accuracy test (CLAUDE.md section 9) proves them.
    subjects: [...SUBJECTS, "physics", "chemistry", "biology"].map((id) => ({ id: id as SubjectId, aiCheckable: id === "maths" || id === "science" })),
    admins,
    teachers,
    assignments,
    students,
    parents,
    links,
    consents,
    attendance,
    homework,
    submissions,
    tests,
    copies,
    remarks,
    sports,
    meetings,
    notifications,
    dataRequests: [],
    leaveNotes: [],
    audit,
    aiUsage,
    alertSettings: {
      reminderHoursBefore: 2,
      graceMinutes: 60,
      weeklyCapPerChild: 3,
      missesBeforeTeacherTold: 3,
      quietHours: { from: "21:00", to: "07:00" },
      channels: { inApp: true, whatsapp: false, sms: false, email: true },
    },
  };
}


function academicYearOf(d: Date): string {
  const start = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

function replaceStudent(students: Student[], groupId: string, roll: number, patch: Partial<Student>) {
  const s = students.find((x) => x.groupId === groupId && x.rollNo === roll)!;
  Object.assign(s, patch);
}
function findStudent(students: Student[], id: string) {
  return students.find((s) => s.id === id)!;
}
function findGroup(groups: Group[], id: string) {
  return groups.find((g) => g.id === id)!;
}
