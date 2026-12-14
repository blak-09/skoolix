/**
 * Teacher screens: attendance, homework posting and checking, tests with AI
 * suggestions and review, manual marks, students, remarks, sports, meetings and
 * parent requests. A teacher only ever sees their own groups
 * (BACKEND: row-level security on teacher_assignments and groups).
 */
import {
  attendancePeriods,
  audit,
  newId,
  notifyParents,
  nowIso,
  publishedMarks,
  teacherGroupIds,
  today,
} from "./access";
import { ApiError, call, ensure, type CallContext } from "./client";
import { getDb, mutate } from "./store";
import type {
  AttendanceStatus,
  DemoDb,
  Group,
  HomeworkAssignment,
  HomeworkSubmission,
  MeetingRequest,
  ParentLink,
  QualityCheck,
  Question,
  Remark,
  SportsEntry,
  Student,
  SubjectId,
  Test,
  TestCopy,
} from "./types";
import { CONFIDENCE_THRESHOLD } from "@/lib/ai-rules";
import { bankFor } from "@/lib/fixtures/content";
import { sumMarks } from "@/lib/fixtures/ids";

/* ---------- helpers ---------- */

const isTeacher = (ctx: CallContext) => ctx.viewer.role === "teacher";
const myGroups = (db: DemoDb, ctx: CallContext) =>
  isTeacher(ctx) ? teacherGroupIds(db, ctx.viewer.userId) : [];
const teaches = (
  db: DemoDb,
  ctx: CallContext,
  groupId: string,
  subjectId?: SubjectId,
) =>
  isTeacher(ctx) &&
  (subjectId
    ? db.assignments.some(
        (a) =>
          a.teacherId === ctx.viewer.userId &&
          a.groupId === groupId &&
          a.subjectId === subjectId,
      )
    : teacherGroupIds(db, ctx.viewer.userId).includes(groupId));
const studentOf = (db: DemoDb, id: string) =>
  db.students.find((s) => s.id === id)!;
const groupOf = (db: DemoDb, id: string) => db.groups.find((g) => g.id === id)!;
const linked = (db: DemoDb, studentId: string) =>
  db.links.some((l) => l.studentId === studentId && l.status === "approved");
/** A copy the AI is not sure about goes to the teacher first. */
/** (The copy's confidence is the lowest of its questions.) */
export const needsLook = (c: TestCopy) =>
  !!c.ai.flagReason || c.ai.confidence < CONFIDENCE_THRESHOLD;

/** Sample question sets for a subject and class (the demo's "use a sample paper"). */
export function sampleQuestions(
  subjectId: SubjectId,
  classLevel: number,
  n = 0,
): { title: string; questions: Question[] } | null {
  const sets = bankFor(subjectId, classLevel);
  if (!sets.length) return null;
  const set = sets[n % sets.length];
  return {
    title: set.title,
    questions: set.questions.slice(0, 5).map((q, i) => ({
      no: i + 1,
      prompt: q.prompt,
      answer: q.answer,
      marks: q.marks,
      sampleMistake: { answer: q.wrong, feedback: q.feedback },
    })),
  };
}

/* ---------- classes ---------- */

export interface MyClass {
  group: Group;
  subjects: SubjectId[];
  isClassTeacher: boolean;
  students: number;
  /** Of `subjects`, the ones AI may check (short answers: Maths, Science at first). */
  aiSubjects: SubjectId[];
}

/** Teacher: the groups they teach, class-teacher groups first. */
export function getMyClasses(): Promise<MyClass[]> {
  return call(
    "read",
    async (ctx) => {
      ensure(isTeacher(ctx));
      const db = await getDb(ctx.orgType);
      return myGroups(db, ctx)
        .map((gid) => {
          const group = groupOf(db, gid);
          const subjects = db.assignments
            .filter(
              (a) => a.teacherId === ctx.viewer.userId && a.groupId === gid,
            )
            .map((a) => a.subjectId);
          return {
            group,
            subjects,
            aiSubjects: subjects.filter(
              (id) => db.subjects.find((x) => x.id === id)?.aiCheckable,
            ),
            isClassTeacher: group.classTeacherId === ctx.viewer.userId,
            students: db.students.filter(
              (s) => s.groupId === gid && s.status === "active",
            ).length,
          };
        })
        .sort(
          (a, b) =>
            Number(b.isClassTeacher) - Number(a.isClassTeacher) ||
            a.group.classLevel - b.group.classLevel,
        );
    },
    () => [],
  );
}

/* ---------- attendance ---------- */

export interface AttendanceDay {
  group: Group;
  date: string;
  /** The period: a subject, or null for the class register of the whole day. */
  subjectId: SubjectId | null;
  /** Every period this teacher may take for this group. */
  options: (SubjectId | null)[];
  rows: {
    student: Student;
    status: AttendanceStatus | null;
    /** For a subject period: what the class register says today, if it was taken. */
    register: AttendanceStatus | null;
  }[];
  saved: boolean;
}

/** Teacher (own group): the roster with the marks already saved for this day and period. */
export function getAttendanceDay(
  groupId: string,
  date: string,
  subjectId: SubjectId | null = null,
): Promise<AttendanceDay> {
  return call("read", async (ctx) => {
    const db = await getDb(ctx.orgType);
    ensure(teaches(db, ctx, groupId));
    ensure(/^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today(), "invalid");
    const options = attendancePeriods(db, ctx.viewer.userId, groupId);
    ensure(options.includes(subjectId));
    const mark = (studentId: string, period: SubjectId | null) =>
      db.attendance.find((a) => a.studentId === studentId && a.date === date && (a.subjectId ?? null) === period)?.status ?? null;
    const rows = db.students
      .filter((s) => s.groupId === groupId && s.status === "active")
      .sort((a, b) => a.rollNo - b.rollNo)
      .map((student) => ({
        student,
        status: mark(student.id, subjectId),
        register: subjectId ? mark(student.id, null) : null,
      }));
    return {
      group: groupOf(db, groupId),
      date,
      subjectId,
      options,
      rows,
      saved: rows.some((r) => r.status !== null),
    };
  });
}

/* ---------- homework ---------- */

export interface HwCounts {
  checked: number;
  needsLook: number;
  notSubmitted: number;
  excused: number;
  checking: number;
  total: number;
}
const countOf = (subs: HomeworkSubmission[]): HwCounts => ({
  checked: subs.filter((s) => s.status === "checked" || s.status === "late")
    .length,
  needsLook: subs.filter((s) => s.status === "needs_teacher").length,
  notSubmitted: subs.filter((s) => s.status === "not_submitted").length,
  excused: subs.filter((s) => s.status === "excused").length,
  checking: subs.filter(
    (s) => s.status === "checking" || s.status === "submitted",
  ).length,
  total: subs.length,
});

export interface PostedHomework {
  assignment: HomeworkAssignment;
  group: Group;
  counts: HwCounts;
}

/** Teacher: homework they posted, newest first, with counts. */
export function getTeacherHomework(): Promise<PostedHomework[]> {
  return call(
    "read",
    async (ctx) => {
      ensure(isTeacher(ctx));
      const db = await getDb(ctx.orgType);
      return db.homework
        .filter((h) => h.createdBy === ctx.viewer.userId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((assignment) => ({
          assignment,
          group: groupOf(db, assignment.groupId),
          counts: countOf(
            db.submissions.filter((s) => s.assignmentId === assignment.id),
          ),
        }));
    },
    () => [],
  );
}

export interface NewHomework {
  groupId: string;
  subjectId: SubjectId;
  title: string;
  instructions: string;
  dueAt: string;
  checkMode: HomeworkAssignment["checkMode"];
  hasWorksheet: boolean;
  /** With an answer key (needed for AI checking). */
  questions: Question[];
  maxMarks: number;
}

/** Teacher (teaches this subject in this group): post homework. Parents are told. Audited. */
export function postHomework(input: NewHomework): Promise<HomeworkAssignment> {
  return call("write", async (ctx) => {
    const db0 = await getDb(ctx.orgType);
    ensure(teaches(db0, ctx, input.groupId, input.subjectId));
    const title = input.title.trim();
    ensure(
      title.length >= 2 &&
        title.length <= 120 &&
        input.instructions.length <= 500,
      "invalid",
    );
    ensure(
      !Number.isNaN(Date.parse(input.dueAt)) &&
        new Date(input.dueAt) > new Date(),
      "invalid",
    );
    // AI checking needs an answer key; the subject must be one AI may check.
    if (input.checkMode === "ai_auto")
      ensure(
        input.questions.length > 0 &&
          db0.subjects.find((s) => s.id === input.subjectId)?.aiCheckable,
        "invalid",
      );
    ensure(input.maxMarks > 0 && input.maxMarks <= 100, "invalid");
    return mutate(ctx.orgType, (db) => {
      const hw: HomeworkAssignment = {
        id: newId("hw"),
        groupId: input.groupId,
        subjectId: input.subjectId,
        title,
        instructions: input.instructions.trim(),
        createdBy: ctx.viewer.userId,
        createdAt: nowIso(),
        dueAt: new Date(input.dueAt).toISOString(),
        graceMinutes: db.alertSettings.graceMinutes,
        maxMarks: input.maxMarks,
        checkMode: input.checkMode,
        hasWorksheet: input.hasWorksheet,
        questions: input.questions,
      };
      db.homework.push(hw);
      for (const s of db.students.filter(
        (x) => x.groupId === hw.groupId && x.status === "active",
      )) {
        db.submissions.push({
          id: `sub-${hw.id}-${s.rollNo}`,
          assignmentId: hw.id,
          studentId: s.id,
          status: "not_submitted",
          attemptNo: 1,
          pages: [],
        });
        notifyParents(db, s.id, {
          kind: "homework_new",
          params: { subject: hw.subjectId, title: hw.title },
          href: "/parent/homework",
        });
      }
      audit(
        db,
        ctx,
        "homework.post",
        `${hw.title} · ${groupOf(db, hw.groupId).name}`,
      );
      return hw;
    });
  });
}

export interface CheckRow {
  submission: HomeworkSubmission;
  student: Student;
  /** Teacher only: the other student whose work looks almost the same. Never a verdict. */
  similarTo?: string;
}
export interface HomeworkCheck {
  assignment: HomeworkAssignment;
  group: Group;
  counts: HwCounts;
  rows: CheckRow[];
  /** Not submitted, past the grace time, no alert sent yet. */
  alertsDue: number;
  pastDue: boolean;
}

const pastGrace = (hw: HomeworkAssignment) =>
  Date.now() > new Date(hw.dueAt).getTime() + hw.graceMinutes * 60000;

/** Teacher (who posted it, or the class teacher): every student's submission. */
export function getHomeworkCheck(assignmentId: string): Promise<HomeworkCheck> {
  return call("read", async (ctx) => {
    const db = await getDb(ctx.orgType);
    const hw = db.homework.find((h) => h.id === assignmentId);
    if (
      !hw ||
      !isTeacher(ctx) ||
      !(
        hw.createdBy === ctx.viewer.userId ||
        groupOf(db, hw.groupId).classTeacherId === ctx.viewer.userId
      )
    )
      throw new ApiError("not_found");
    const subs = db.submissions.filter((s) => s.assignmentId === hw.id);
    const order: Record<string, number> = {
      needs_teacher: 0,
      checking: 1,
      submitted: 1,
      not_submitted: 2,
      late: 3,
      checked: 3,
      excused: 4,
    };
    const rows = subs
      .map((submission) => {
        const other = submission.possibleCopyOf
          ? db.submissions.find((x) => x.id === submission.possibleCopyOf)
          : undefined;
        return {
          submission,
          student: studentOf(db, submission.studentId),
          similarTo: other ? studentOf(db, other.studentId).name : undefined,
        };
      })
      .sort(
        (a, b) =>
          order[a.submission.status] - order[b.submission.status] ||
          a.student.rollNo - b.student.rollNo,
      );
    return {
      assignment: hw,
      group: groupOf(db, hw.groupId),
      counts: countOf(subs),
      rows,
      alertsDue: pastGrace(hw)
        ? subs.filter(
            (s) =>
              s.status === "not_submitted" &&
              !s.notDoneAlertSent &&
              !s.notDoneAlertQueued,
          ).length
        : 0,
      pastDue: pastGrace(hw),
    };
  });
}

async function teacherSubmission(ctx: CallContext, submissionId: string) {
  const db = await getDb(ctx.orgType);
  const sub = db.submissions.find((s) => s.id === submissionId);
  const hw = sub && db.homework.find((h) => h.id === sub.assignmentId);
  if (
    !sub ||
    !hw ||
    !isTeacher(ctx) ||
    !(
      hw.createdBy === ctx.viewer.userId ||
      groupOf(db, hw.groupId).classTeacherId === ctx.viewer.userId
    )
  )
    throw new ApiError("not_found");
}

/**
 * Teacher: accept the AI result, or set their own marks and feedback (an override).
 * The student and parent then see it. Overrides are audited and feed the accuracy report.
 */
export function acceptHomework(
  submissionId: string,
  override?: { marks: number; feedback: string },
): Promise<HomeworkSubmission> {
  return call("write", async (ctx) => {
    await teacherSubmission(ctx, submissionId);
    return mutate(ctx.orgType, (db) => {
      const sub = db.submissions.find((s) => s.id === submissionId)!;
      const hw = db.homework.find((h) => h.id === sub.assignmentId)!;
      ensure(sub.pages.length > 0, "invalid");
      const aiMarks = sub.ai?.questions.length ? sub.ai.total : undefined;
      const marks = override?.marks ?? aiMarks;
      ensure(
        marks !== undefined && marks >= 0 && marks <= hw.maxMarks,
        "invalid",
      );
      const wrong = sub.ai?.questions.find((q) => q.verdict !== "correct");
      const feedback =
        override?.feedback.trim() ||
        (wrong
          ? `Q${wrong.qNo}: ${wrong.feedback}`
          : "All correct. Well done!");
      ensure(feedback.length <= 300, "invalid");
      const changed =
        override !== undefined &&
        (override.marks !== aiMarks || !!override.feedback.trim());
      sub.status =
        new Date(sub.submittedAt ?? 0).getTime() >
        new Date(hw.dueAt).getTime() + hw.graceMinutes * 60000
          ? "late"
          : "checked";
      sub.result = {
        marks,
        max: hw.maxMarks,
        feedback,
        source: changed || aiMarks === undefined ? "teacher" : "ai",
        by: ctx.viewer.userId,
        at: nowIso(),
      };
      notifyParents(db, sub.studentId, {
        kind: "homework_checked",
        params: {
          subject: hw.subjectId,
          title: hw.title,
          marks,
          max: hw.maxMarks,
        },
        href: "/parent/homework",
      });
      audit(
        db,
        ctx,
        changed ? "homework.override" : "homework.accept",
        `${hw.title} · ${studentOf(db, sub.studentId).name}${changed && aiMarks !== undefined ? ` · AI ${aiMarks} → ${marks}` : ""}`,
      );
      return sub;
    });
  });
}

/** Teacher: ask the student to do it again (a calm note to the parent). Audited. */
export function askRedo(
  submissionId: string,
  note: string,
): Promise<HomeworkSubmission> {
  return call("write", async (ctx) => {
    await teacherSubmission(ctx, submissionId);
    ensure(note.trim().length >= 3 && note.length <= 200, "invalid");
    return mutate(ctx.orgType, (db) => {
      const sub = db.submissions.find((s) => s.id === submissionId)!;
      const hw = db.homework.find((h) => h.id === sub.assignmentId)!;
      ensure(sub.pages.length > 0, "invalid");
      sub.status = "not_submitted";
      sub.redoNote = note.trim();
      delete sub.result;
      // The redo has its own deadline: no "not done" alert for the first attempt.
      sub.notDoneAlertSent = true;
      notifyParents(db, sub.studentId, {
        kind: "homework_redo",
        params: { subject: hw.subjectId, title: hw.title },
        href: "/parent/homework",
      });
      audit(
        db,
        ctx,
        "homework.redo",
        `${hw.title} · ${studentOf(db, sub.studentId).name}`,
      );
      return sub;
    });
  });
}

/** Teacher: undo an accept or an excuse; the work goes back to "needs your look" (or "not submitted"). Audited. */
export function reopenSubmission(
  submissionId: string,
): Promise<HomeworkSubmission> {
  return call("write", async (ctx) => {
    await teacherSubmission(ctx, submissionId);
    return mutate(ctx.orgType, (db) => {
      const sub = db.submissions.find((s) => s.id === submissionId)!;
      const hw = db.homework.find((h) => h.id === sub.assignmentId)!;
      ensure(["checked", "late", "excused"].includes(sub.status), "invalid");
      sub.status = sub.pages.length ? "needs_teacher" : "not_submitted";
      delete sub.result;
      delete sub.excuseReason;
      audit(
        db,
        ctx,
        "homework.reopen",
        `${hw.title} · ${studentOf(db, sub.studentId).name}`,
      );
      return sub;
    });
  });
}

const inQuietHours = (d: Date, from: string, to: string) => {
  const m = d.getHours() * 60 + d.getMinutes();
  const [fh, fm] = from.split(":").map(Number);
  const [th, tm] = to.split(":").map(Number);
  const f = fh * 60 + fm;
  const t = th * 60 + tm;
  return f > t ? m >= f || m < t : m >= f && m < t;
};

export interface AlertRun {
  sent: number;
  queued: number;
  /** Children over the weekly cap: their parent gets one gentle summary instead, and the class teacher is told. */
  summarised: number;
}

/**
 * Teacher: send the "not done" alerts for one homework, after the grace time.
 * Rules (CLAUDE.md 7.6): at most one per homework per child; a weekly cap per child,
 * after which the parent gets one gentle weekly summary and the class teacher is told;
 * quiet hours hold alerts until morning. Excused work never alerts.
 * BACKEND: a scheduled job runs this automatically; the button is for the teacher's peace of mind.
 */
export function sendNotDoneAlerts(
  assignmentId: string,
  now: Date = new Date(),
): Promise<AlertRun> {
  return call("write", async (ctx) => {
    const db0 = await getDb(ctx.orgType);
    const hw0 = db0.homework.find((h) => h.id === assignmentId);
    if (
      !hw0 ||
      !isTeacher(ctx) ||
      !(
        hw0.createdBy === ctx.viewer.userId ||
        groupOf(db0, hw0.groupId).classTeacherId === ctx.viewer.userId
      )
    )
      throw new ApiError("not_found");
    ensure(
      now.getTime() > new Date(hw0.dueAt).getTime() + hw0.graceMinutes * 60000,
      "invalid",
    );
    return mutate(ctx.orgType, (db) => {
      const hw = db.homework.find((h) => h.id === assignmentId)!;
      const rules = db.alertSettings;
      const quiet = inQuietHours(
        now,
        rules.quietHours.from,
        rules.quietHours.to,
      );
      const weekAgo = new Date(now.getTime() - 7 * 86400000).toISOString();
      const out: AlertRun = { sent: 0, queued: 0, summarised: 0 };
      for (const sub of db.submissions.filter(
        (s) =>
          s.assignmentId === hw.id &&
          s.status === "not_submitted" &&
          !s.notDoneAlertSent &&
          !s.notDoneAlertQueued,
      )) {
        const thisWeek = db.notifications.filter(
          (n) =>
            n.studentId === sub.studentId &&
            n.kind === "homework_not_done" &&
            n.createdAt >= weekAgo,
        );
        const parentsAlerted =
          new Set(thisWeek.map((n) => n.parentId)).size || 1;
        const alertsThisWeek = thisWeek.length / parentsAlerted;
        if (alertsThisWeek >= rules.weeklyCapPerChild) {
          sub.notDoneAlertSent = true; // counted, but no separate alert
          const summarySent = db.notifications.some(
            (n) =>
              n.studentId === sub.studentId &&
              n.kind === "homework_summary" &&
              n.createdAt >= weekAgo,
          );
          if (!summarySent) {
            notifyParents(db, sub.studentId, {
              kind: "homework_summary",
              params: { n: alertsThisWeek + 1 },
              href: "/parent/homework",
            });
            const ct = groupOf(db, hw.groupId).classTeacherId;
            if (ct)
              db.notifications.unshift({
                id: newId("n"),
                teacherId: ct,
                studentId: sub.studentId,
                kind: "homework_pattern",
                params: {
                  n: alertsThisWeek + 1,
                  child: studentOf(db, sub.studentId).name,
                },
                createdAt: nowIso(),
                read: false,
                href: `/teacher/students/${sub.studentId}`,
              });
            out.summarised++;
          }
          continue;
        }
        if (quiet) {
          sub.notDoneAlertQueued = true;
          out.queued++;
          continue;
        }
        sub.notDoneAlertSent = true;
        const before = db.notifications.length;
        notifyParents(db, sub.studentId, {
          kind: "homework_not_done",
          params: { subject: hw.subjectId, title: hw.title },
          href: "/parent/homework",
        });
        if (db.notifications.length > before) out.sent++; // children with no linked parent get nothing
      }
      audit(
        db,
        ctx,
        "homework.alerts",
        `${hw.title} · ${out.sent} sent · ${out.queued} queued · ${out.summarised} summarised`,
      );
      return out;
    });
  });
}

/* ---------- tests ---------- */

export interface TestRow {
  test: Test;
  group: Group;
  copies: number;
  confident: number;
  needsLook: number;
  approved: number;
}

/** Teacher: tests they set, newest first. */
export function getTeacherTests(): Promise<TestRow[]> {
  return call(
    "read",
    async (ctx) => {
      ensure(isTeacher(ctx));
      const db = await getDb(ctx.orgType);
      return db.tests
        .filter((t) => t.createdBy === ctx.viewer.userId)
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((test) => {
          const cs = db.copies.filter((c) => c.testId === test.id);
          const open = cs.filter((c) => c.status !== "approved");
          return {
            test,
            group: groupOf(db, test.groupId),
            copies: cs.length,
            confident: open.filter((c) => !needsLook(c)).length,
            needsLook: open.filter(needsLook).length,
            approved: cs.length - open.length,
          };
        });
    },
    () => [],
  );
}

export interface TestDetail {
  test: Test;
  group: Group;
  roster: Student[];
}

async function ownTest(ctx: CallContext, testId: string) {
  const db = await getDb(ctx.orgType);
  const test = db.tests.find((t) => t.id === testId);
  if (!test || !isTeacher(ctx) || test.createdBy !== ctx.viewer.userId)
    throw new ApiError("not_found");
  return { db, test };
}

/** Teacher (who set it): a test with its class list. */
export function getTestDetail(testId: string): Promise<TestDetail> {
  return call("read", async (ctx) => {
    const { db, test } = await ownTest(ctx, testId);
    return {
      test,
      group: groupOf(db, test.groupId),
      roster: db.students
        .filter((s) => s.groupId === test.groupId && s.status === "active")
        .sort((a, b) => a.rollNo - b.rollNo),
    };
  });
}

export interface NewTest {
  groupId: string;
  subjectId: SubjectId;
  title: string;
  date: string;
  questions: Question[];
}

/** Teacher (teaches this subject in this group): step 1 of the wizard. Audited. */
export function createTest(input: NewTest): Promise<Test> {
  return call("write", async (ctx) => {
    const db0 = await getDb(ctx.orgType);
    ensure(teaches(db0, ctx, input.groupId, input.subjectId));
    ensure(
      input.title.trim().length >= 2 &&
        input.title.length <= 120 &&
        /^\d{4}-\d{2}-\d{2}$/.test(input.date),
      "invalid",
    );
    ensure(
      input.questions.length >= 1 && input.questions.length <= 40,
      "invalid",
    );
    ensure(
      input.questions.every(
        (q) => q.marks > 0 && q.marks <= 50 && q.answer.trim().length > 0,
      ),
      "invalid",
    );
    return mutate(ctx.orgType, (db) => {
      const test: Test = {
        id: newId("test"),
        groupId: input.groupId,
        subjectId: input.subjectId,
        title: input.title.trim(),
        date: input.date,
        questions: input.questions.map((q, i) => ({ ...q, no: i + 1 })),
        totalMarks: input.questions.reduce((s, q) => s + q.marks, 0),
        createdBy: ctx.viewer.userId,
        status: "draft",
        mode: "ai",
        uploads: [],
      };
      db.tests.push(test);
      audit(
        db,
        ctx,
        "test.create",
        `${test.title} · ${groupOf(db, test.groupId).name}`,
      );
      return test;
    });
  });
}

/**
 * Teacher: step 2, add copies (one per student). Blurry pages are kept but flagged,
 * so the teacher can retake them. BACKEND: files go to private storage.
 */
export function addTestCopies(
  testId: string,
  uploads: { studentId: string; quality: QualityCheck; pages: number }[],
): Promise<Test> {
  return call("write", async (ctx) => {
    const { db: db0, test: t0 } = await ownTest(ctx, testId);
    ensure(t0.status === "draft", "invalid");
    ensure(
      uploads.every(
        (u) =>
          studentOf(db0, u.studentId)?.groupId === t0.groupId &&
          u.pages >= 1 &&
          u.pages <= 12,
      ),
      "invalid",
    );
    return mutate(ctx.orgType, (db) => {
      const test = db.tests.find((t) => t.id === testId)!;
      const byStudent = new Map(
        (test.uploads ?? []).map((u) => [u.studentId, u]),
      );
      for (const u of uploads) byStudent.set(u.studentId, u); // a retake replaces the old copy
      test.uploads = [...byStudent.values()];
      audit(db, ctx, "test.copies_add", `${test.title} · ${uploads.length}`);
      return test;
    });
  });
}

export interface AiRun {
  checked: number;
  confident: number;
  needsLook: number;
  costPaise: number;
  capReached: boolean;
}

/**
 * Teacher: step 3, run the (fake) AI check on every clear copy. Nothing is visible to
 * parents afterwards: the copies wait for review. Cost is logged; when the monthly cap
 * is reached the copies still arrive, marked for the teacher, and nothing fails silently.
 */
export function runTestAiCheck(testId: string): Promise<AiRun> {
  return call("write", async (ctx) => {
    const { test: t0 } = await ownTest(ctx, testId);
    ensure(t0.status === "draft" && (t0.uploads?.length ?? 0) > 0, "invalid");
    const { makeAttempt } = await import("@/lib/fixtures/sheets");
    const { createRng } = await import("@/lib/fixtures/rng");
    return mutate(ctx.orgType, (db) => {
      const test = db.tests.find((t) => t.id === testId)!;
      const group = groupOf(db, test.groupId);
      const usage = db.aiUsage[db.aiUsage.length - 1];
      const rng = createRng(
        [...testId].reduce((a, c) => a * 31 + c.charCodeAt(0), 11) >>> 0,
      );
      const out: AiRun = {
        checked: 0,
        confident: 0,
        needsLook: 0,
        costPaise: 0,
        capReached: false,
      };
      for (const u of test.uploads ?? []) {
        if (u.quality.blurry || u.quality.dark || u.quality.cropped) continue; // retake first; never checked
        const st = studentOf(db, u.studentId);
        const capReached = !!usage && usage.costPaise >= usage.capPaise;
        const { page, ai } = makeAttempt({
          rng,
          id: `${test.id}-${st.rollNo}`,
          questions: test.questions.map((q) => ({
            prompt: q.prompt,
            answer: q.answer,
            marks: q.marks,
            wrong: q.sampleMistake?.answer ?? "?",
            feedback: q.sampleMistake?.feedback ?? "Check this step again.",
          })),
          skill: 0.55 + rng.next() * 0.4,
          style: rng.pick(["neat", "neat", "cursive", "rough"] as const),
          header: `${st.name} · Roll ${st.rollNo}`,
          checkedAt: nowIso(),
          model: "vision-large (sample)",
        });
        const copy: TestCopy = {
          id: `copy-${test.id}-${st.rollNo}`,
          testId: test.id,
          studentId: st.id,
          pages: Array.from({ length: u.pages }, (_, i) => ({
            ...page,
            id: `${page.id}-${i + 1}`,
            pageNo: i + 1,
          })),
          ai: capReached
            ? {
                ...ai,
                questions: ai.questions.map((q) => ({
                  ...q,
                  marks: 0,
                  confidence: 0,
                  feedback: "",
                })),
                total: 0,
                confidence: 0,
                flagReason: "cap_reached",
                costPaise: 0,
              }
            : { ...ai, costPaise: ai.costPaise * 3 },
          status: "ai_done",
        };
        db.copies = db.copies.filter((c) => c.id !== copy.id);
        db.copies.push(copy);
        out.checked++;
        if (capReached) out.capReached = true;
        else if (usage) {
          usage.checks++;
          usage.costPaise += copy.ai.costPaise;
          out.costPaise += copy.ai.costPaise;
        }
        if (needsLook(copy)) {
          out.needsLook++;
          if (usage) usage.sentToTeacher++;
        } else out.confident++;
      }
      test.status = "in_review";
      test.uploads = (test.uploads ?? []).filter(
        (u) => u.quality.blurry || u.quality.dark || u.quality.cropped,
      );
      audit(
        db,
        ctx,
        "test.ai_check",
        `${test.title} · ${group.name} · ${out.checked} copies`,
      );
      return out;
    });
  });
}

export interface ReviewCopy {
  copy: TestCopy;
  student: Student;
  needsLook: boolean;
}
export interface TestReview {
  test: Test;
  group: Group;
  copies: ReviewCopy[];
}

/** Teacher (who set it): every copy with the AI suggestions, "please check" ones first. */
export function getTestReview(testId: string): Promise<TestReview> {
  return call("read", async (ctx) => {
    const { db, test } = await ownTest(ctx, testId);
    const copies = db.copies
      .filter((c) => c.testId === testId)
      .map((copy) => ({
        copy,
        student: studentOf(db, copy.studentId),
        needsLook: needsLook(copy),
      }))
      .sort(
        (a, b) =>
          Number(a.copy.status === "approved") -
            Number(b.copy.status === "approved") ||
          Number(b.needsLook) - Number(a.needsLook) ||
          a.student.rollNo - b.student.rollNo,
      );
    return { test, group: groupOf(db, test.groupId), copies };
  });
}

/** Teacher: approve every copy the AI was confident about, with the AI's marks. Each is audited. */
export function approveConfidentCopies(
  testId: string,
): Promise<{ approved: number }> {
  return call("write", async (ctx) => {
    await ownTest(ctx, testId);
    return mutate(ctx.orgType, (db) => {
      const test = db.tests.find((t) => t.id === testId)!;
      let approved = 0;
      for (const copy of db.copies.filter(
        (c) => c.testId === testId && c.status !== "approved" && !needsLook(c),
      )) {
        copy.review = {
          marks: Object.fromEntries(
            copy.ai.questions.map((q) => [q.qNo, q.marks]),
          ),
          comment: "",
          approvedBy: ctx.viewer.userId,
          approvedAt: nowIso(),
        };
        copy.status = "approved";
        notifyParents(db, copy.studentId, {
          kind: "marks_published",
          params: {
            subject: test.subjectId,
            title: test.title,
            marks: sumMarks(copy),
            max: test.totalMarks,
          },
          href: "/parent/marks",
        });
        approved++;
      }
      if (
        db.copies
          .filter((c) => c.testId === testId)
          .every((c) => c.status === "approved")
      )
        test.status = "published";
      audit(
        db,
        ctx,
        "test.approve_confident",
        `${test.title} · ${approved} copies`,
      );
      return { approved };
    });
  });
}

/**
 * Teacher: reopen an approved copy to change it. Parents stop seeing it until it is
 * approved again (so they never see a half-edited mark). Audited.
 */
export function reopenTestCopy(copyId: string): Promise<TestCopy> {
  return call("write", async (ctx) => {
    const db0 = await getDb(ctx.orgType);
    const c0 = db0.copies.find((c) => c.id === copyId);
    if (!c0) throw new ApiError("not_found");
    await ownTest(ctx, c0.testId);
    return mutate(ctx.orgType, (db) => {
      const copy = db.copies.find((c) => c.id === copyId)!;
      const test = db.tests.find((t) => t.id === copy.testId)!;
      ensure(copy.status === "approved" && copy.review, "invalid");
      copy.draft = copy.review;
      delete copy.review;
      copy.status = "ai_done";
      copy.reopenedAt = nowIso();
      test.status = "in_review";
      audit(
        db,
        ctx,
        "test.reopen",
        `${test.title} · ${studentOf(db, copy.studentId).name}`,
      );
      return copy;
    });
  });
}

/* ---------- manual marks ---------- */

export interface ManualMarks {
  groupId: string;
  subjectId: SubjectId;
  title: string;
  date: string;
  max: number;
  /** Student id → marks; null means absent / not entered. */
  marks: Record<string, number | null>;
}

/**
 * Teacher: marks typed by hand (no copies). Published straight away, because the
 * teacher typed them: there is no AI suggestion to approve. Audited.
 */
export function publishManualMarks(input: ManualMarks): Promise<Test> {
  return call("write", async (ctx) => {
    const db0 = await getDb(ctx.orgType);
    ensure(teaches(db0, ctx, input.groupId, input.subjectId));
    ensure(
      input.title.trim().length >= 2 &&
        input.max > 0 &&
        input.max <= 200 &&
        /^\d{4}-\d{2}-\d{2}$/.test(input.date),
      "invalid",
    );
    const roster = db0.students.filter((s) => s.groupId === input.groupId);
    ensure(
      Object.entries(input.marks).every(
        ([id, m]) =>
          roster.some((s) => s.id === id) &&
          (m === null || (m >= 0 && m <= input.max)),
      ),
      "invalid",
    );
    return mutate(ctx.orgType, (db) => {
      const test: Test = {
        id: newId("test"),
        groupId: input.groupId,
        subjectId: input.subjectId,
        title: input.title.trim(),
        date: input.date,
        questions: [{ no: 1, prompt: "Total", answer: "", marks: input.max }],
        totalMarks: input.max,
        createdBy: ctx.viewer.userId,
        status: "published",
        mode: "manual",
      };
      db.tests.push(test);
      for (const [studentId, m] of Object.entries(input.marks)) {
        if (m === null) continue;
        const copy: TestCopy = {
          id: `copy-${test.id}-${studentOf(db, studentId).rollNo}`,
          testId: test.id,
          studentId,
          pages: [],
          ai: {
            questions: [],
            total: 0,
            max: input.max,
            confidence: 1,
            completeness: 1,
            model: "manual",
            costPaise: 0,
            checkedAt: nowIso(),
          },
          review: {
            marks: { 1: m },
            comment: "",
            approvedBy: ctx.viewer.userId,
            approvedAt: nowIso(),
          },
          status: "approved",
        };
        db.copies.push(copy);
        notifyParents(db, studentId, {
          kind: "marks_published",
          params: {
            subject: test.subjectId,
            title: test.title,
            marks: m,
            max: input.max,
          },
          href: "/parent/marks",
        });
      }
      audit(
        db,
        ctx,
        "marks.publish_manual",
        `${test.title} · ${groupOf(db, test.groupId).name}`,
      );
      return test;
    });
  });
}

/* ---------- students, remarks, sports ---------- */

export interface StudentRow {
  student: Student;
  group: Group;
  parentLinked: boolean;
}

/** Teacher: students of their groups. */
export function getMyStudents(): Promise<StudentRow[]> {
  return call(
    "read",
    async (ctx) => {
      ensure(isTeacher(ctx));
      const db = await getDb(ctx.orgType);
      const gids = myGroups(db, ctx);
      return db.students
        .filter((s) => gids.includes(s.groupId) && s.status === "active")
        .map((student) => ({
          student,
          group: groupOf(db, student.groupId),
          parentLinked: linked(db, student.id),
        }))
        .sort(
          (a, b) =>
            a.group.classLevel - b.group.classLevel ||
            a.group.name.localeCompare(b.group.name) ||
            a.student.rollNo - b.student.rollNo,
        );
    },
    () => [],
  );
}

export interface StudentProfile extends StudentRow {
  attendance: { percent: number; absent: number; late: number; days: number };
  marks: {
    testId: string;
    title: string;
    subjectId: SubjectId;
    date: string;
    marks: number | null;
    max: number;
  }[];
  remarks: Remark[];
  sports: SportsEntry[];
  homework: { done: number; missed: number };
}

/** Teacher (own groups): one student's profile. Only school information: no photo, no address. */
export function getStudentProfile(studentId: string): Promise<StudentProfile> {
  return call("read", async (ctx) => {
    const db = await getDb(ctx.orgType);
    const student = db.students.find((s) => s.id === studentId);
    if (!student || !myGroups(db, ctx).includes(student.groupId))
      throw new ApiError("not_found");
    const since = new Date(Date.now() - 30 * 86400000)
      .toISOString()
      .slice(0, 10);
    const att = db.attendance.filter(
      (a) => a.studentId === studentId && a.date >= since && !a.subjectId,
    );
    const n = (s: AttendanceStatus) => att.filter((a) => a.status === s).length;
    const subs = db.submissions.filter((s) => s.studentId === studentId);
    return {
      student,
      group: groupOf(db, student.groupId),
      parentLinked: linked(db, studentId),
      attendance: {
        percent: att.length
          ? Math.round(((n("present") + n("late")) / att.length) * 100)
          : 100,
        absent: n("absent"),
        late: n("late"),
        days: att.length,
      },
      marks: db.tests
        .filter((t) => t.groupId === student.groupId)
        .flatMap((t) => {
          const c = db.copies.find(
            (x) => x.testId === t.id && x.studentId === studentId,
          );
          return c
            ? [
                {
                  testId: t.id,
                  title: t.title,
                  subjectId: t.subjectId,
                  date: t.date,
                  marks: publishedMarks(c),
                  max: t.totalMarks,
                },
              ]
            : [];
        })
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 6),
      remarks: db.remarks
        .filter((r) => r.studentId === studentId)
        .sort((a, b) => b.date.localeCompare(a.date)),
      sports: db.sports
        .filter((s) => s.studentId === studentId)
        .sort((a, b) => b.date.localeCompare(a.date)),
      homework: {
        done: subs.filter((s) =>
          ["checked", "late", "needs_teacher", "checking"].includes(s.status),
        ).length,
        missed: subs.filter(
          (s) => s.status === "not_submitted" && s.notDoneAlertSent,
        ).length,
      },
    };
  });
}

/** Teacher (own groups): a remark. The parent sees it only if "show to parent" is on. Audited. */
export function addRemark(
  studentId: string,
  r: Pick<Remark, "type" | "category" | "text" | "visibleToParent">,
): Promise<Remark> {
  return call("write", async (ctx) => {
    const db0 = await getDb(ctx.orgType);
    const st = db0.students.find((s) => s.id === studentId);
    ensure(st && myGroups(db0, ctx).includes(st.groupId));
    const text = r.text.trim();
    ensure(
      text.length >= 3 &&
        text.length <= 300 &&
        ["positive", "attention"].includes(r.type) &&
        ["academic", "behaviour"].includes(r.category),
      "invalid",
    );
    return mutate(ctx.orgType, (db) => {
      const remark: Remark = {
        id: newId("r"),
        studentId,
        teacherId: ctx.viewer.userId,
        type: r.type,
        category: r.category,
        text,
        date: today(),
        visibleToParent: r.visibleToParent,
      };
      db.remarks.push(remark);
      if (remark.visibleToParent)
        notifyParents(db, studentId, {
          kind: "remark",
          params: { type: remark.type },
          href: "/parent/remarks",
        });
      audit(
        db,
        ctx,
        "remark.add",
        `${studentOf(db, studentId).name} · ${remark.type}${remark.visibleToParent ? " · shown to parent" : ""}`,
      );
      return remark;
    });
  });
}

/** Teacher (own groups): a sports entry. Parents see it under Sports. Audited. */
export function addSportsEntry(
  studentId: string,
  e: Pick<SportsEntry, "event" | "result" | "date" | "hasCertificate">,
): Promise<SportsEntry> {
  return call("write", async (ctx) => {
    const db0 = await getDb(ctx.orgType);
    const st = db0.students.find((s) => s.id === studentId);
    ensure(st && myGroups(db0, ctx).includes(st.groupId));
    ensure(
      e.event.trim().length >= 2 &&
        e.event.length <= 80 &&
        e.result.trim().length >= 1 &&
        e.result.length <= 60 &&
        /^\d{4}-\d{2}-\d{2}$/.test(e.date) &&
        e.date <= today(),
      "invalid",
    );
    return mutate(ctx.orgType, (db) => {
      const entry: SportsEntry = {
        id: newId("sp"),
        studentId,
        event: e.event.trim(),
        result: e.result.trim(),
        date: e.date,
        hasCertificate: e.hasCertificate,
      };
      db.sports.push(entry);
      notifyParents(db, studentId, {
        kind: "sports",
        params: { event: entry.event, result: entry.result },
        href: "/parent/sports",
      });
      audit(
        db,
        ctx,
        "sports.add",
        `${studentOf(db, studentId).name} · ${entry.event}`,
      );
      return entry;
    });
  });
}

/* ---------- meetings ---------- */

export interface TeacherMeeting extends MeetingRequest {
  studentName: string;
  groupName: string;
  parentName: string;
}

/** Teacher: meeting requests addressed to them, waiting ones first. */
export function getTeacherMeetings(): Promise<TeacherMeeting[]> {
  return call(
    "read",
    async (ctx) => {
      ensure(isTeacher(ctx));
      const db = await getDb(ctx.orgType);
      return db.meetings
        .filter((m) => m.teacherId === ctx.viewer.userId)
        .sort(
          (a, b) =>
            Number(b.status === "waiting") - Number(a.status === "waiting") ||
            b.createdAt.localeCompare(a.createdAt),
        )
        .map((m) => {
          const st = studentOf(db, m.studentId);
          return {
            ...m,
            studentName: st.name,
            groupName: groupOf(db, st.groupId).name,
            parentName: db.parents.find((p) => p.id === m.parentId)?.name ?? "",
          };
        });
    },
    () => [],
  );
}

/** Teacher: accept (with a time) or decline (kindly). The parent is told. Audited. */
export function answerMeeting(
  meetingId: string,
  decision: "confirmed" | "declined",
  reply: string,
): Promise<MeetingRequest> {
  return call("write", async (ctx) => {
    const db0 = await getDb(ctx.orgType);
    const m0 = db0.meetings.find((m) => m.id === meetingId);
    if (!m0 || !isTeacher(ctx) || m0.teacherId !== ctx.viewer.userId)
      throw new ApiError("not_found");
    ensure(
      m0.status === "waiting" &&
        reply.length <= 300 &&
        (decision === "declined" || reply.trim().length >= 2),
      "invalid",
    );
    return mutate(ctx.orgType, (db) => {
      const m = db.meetings.find((x) => x.id === meetingId)!;
      m.status = decision;
      m.reply = reply.trim() || undefined;
      db.notifications.unshift({
        id: newId("n"),
        parentId: m.parentId,
        studentId: m.studentId,
        kind: "meeting",
        params: { status: decision },
        createdAt: nowIso(),
        read: false,
        href: "/parent/meetings",
      });
      audit(
        db,
        ctx,
        `meeting.${decision === "confirmed" ? "accept" : "decline"}`,
        studentOf(db, m.studentId).name,
      );
      return m;
    });
  });
}

/* ---------- parent requests (class teacher; the admin sees all) ---------- */

export interface ParentRequest {
  link: ParentLink;
  parentName: string;
  phoneMasked: string;
  /** The student whose admission number was typed, if it exists in the school. */
  student?: Student;
  group?: Group;
  /** False when the number typed does not match a student in this teacher's class. */
  matches: boolean;
}

const maskPhone = (p: string) => p.replace(/\d(?=[\d ]{4})/g, "•");

/** Class teacher: pending join requests for their class. Admin: all pending requests. */
export function getParentRequests(): Promise<ParentRequest[]> {
  return call(
    "read",
    async (ctx) => {
      ensure(ctx.viewer.role === "teacher" || ctx.viewer.role === "admin");
      const db = await getDb(ctx.orgType);
      const ctGroups = db.groups
        .filter((g) => g.classTeacherId === ctx.viewer.userId)
        .map((g) => g.id);
      return db.links
        .filter((l) => l.status === "pending")
        .map((link) => {
          const student =
            db.students.find((s) => s.id === link.studentId) ??
            db.students.find(
              (s) =>
                s.admissionNo.toUpperCase() ===
                link.admissionNoEntered.toUpperCase(),
            );
          const parent = db.parents.find((p) => p.id === link.parentId);
          return {
            link,
            parentName: parent?.name ?? "",
            phoneMasked: maskPhone(parent?.phone ?? ""),
            student,
            group: student && groupOf(db, student.groupId),
            matches:
              !!student &&
              student.admissionNo.toUpperCase() ===
                link.admissionNoEntered.toUpperCase(),
          };
        })
        .filter(
          (r) =>
            ctx.viewer.role === "admin" ||
            (r.student && ctGroups.includes(r.student.groupId)),
        )
        .sort((a, b) => a.link.requestedAt.localeCompare(b.link.requestedAt));
    },
    () => [],
  );
}

/** Class teacher (own class) or admin: approve or reject a join request. Audited; the parent is told. */
export function decideParentRequest(
  linkId: string,
  decision: "approved" | "rejected",
  reason = "",
): Promise<ParentLink> {
  return call("write", async (ctx) => {
    const db0 = await getDb(ctx.orgType);
    const l0 = db0.links.find((l) => l.id === linkId);
    if (!l0) throw new ApiError("not_found");
    const st = db0.students.find((s) => s.id === l0.studentId);
    const allowed =
      ctx.viewer.role === "admin" ||
      (ctx.viewer.role === "teacher" &&
        !!st &&
        db0.groups.find((g) => g.id === st.groupId)?.classTeacherId ===
          ctx.viewer.userId);
    if (!allowed) throw new ApiError("not_found");
    ensure(l0.status === "pending", "invalid");
    // Approving needs a real student whose admission number matches what the parent typed.
    if (decision === "approved")
      ensure(
        st &&
          st.admissionNo.toUpperCase() === l0.admissionNoEntered.toUpperCase(),
        "invalid",
      );
    ensure(reason.length <= 200, "invalid");
    return mutate(ctx.orgType, (db) => {
      const l = db.links.find((x) => x.id === linkId)!;
      l.status = decision;
      l.decidedBy = ctx.viewer.userId;
      l.decidedAt = nowIso();
      if (reason.trim()) l.rejectReason = reason.trim();
      if (decision === "approved")
        db.notifications.unshift({
          id: newId("n"),
          parentId: l.parentId,
          studentId: l.studentId,
          kind: "link_approved",
          params: {},
          createdAt: nowIso(),
          read: false,
          href: "/parent",
        });
      audit(
        db,
        ctx,
        `parent_link.${decision === "approved" ? "approve" : "reject"}`,
        l.admissionNoEntered,
      );
      return l;
    });
  });
}
