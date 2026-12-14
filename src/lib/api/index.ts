/**
 * The Skoolix data layer. Screens call only these functions.
 *
 * Each function says who may call it. Today the rule is checked against the fake
 * data; the backend will enforce the same rule with row-level security
 * ("BACKEND:" comments mark where). docs/api-needs.md will list them all.
 */
import { call, ensure, type CallContext } from "./client";
import { getDb, mutate } from "./store";
import type {
  AttendanceRecord,
  AuditEntry,
  OrgType,
  AttendanceStatus,
  Group,
  HomeworkAssignment,
  HomeworkSubmission,
  Notification,
  Student,
  SubjectId,
  Test,
  TestCopy,
} from "./types";
import { sumMarks } from "@/lib/fixtures/ids";

export { ApiError, configureApi } from "./client";
export * from "./parent";
export * from "./auth";
export * from "./teacher";
export * from "./admin";
import { needsLook } from "./teacher";
export type * from "./types";

import {
  attendancePeriods,
  audit,
  canSeeStudent,
  notifyParents,
  nowIso,
  parentStudentIds,
  publishedMarks,
  teacherGroupIds,
  today,
} from "./access";

/* =====================================================================
 * Shared
 * ===================================================================== */

export interface Me {
  role: CallContext["viewer"]["role"];
  name: string;
  title?: string;
  position?: string;
}

/** Anyone signed in. */
export function getOrg() {
  return call("read", async (ctx) => (await getDb(ctx.orgType)).org);
}

/** Anyone signed in: their own name. */
export function getMe(): Promise<Me> {
  return call("read", async (ctx) => {
    const db = await getDb(ctx.orgType);
    const { role, userId } = ctx.viewer;
    if (role === "teacher") {
      const t = db.teachers.find((x) => x.id === userId)!;
      return { role, name: t.name, title: t.title };
    }
    if (role === "admin") {
      const a = db.admins.find((x) => x.id === userId)!;
      return { role, name: a.name, title: a.title, position: a.position };
    }
    return { role, name: db.parents.find((x) => x.id === userId)!.name };
  });
}

/** Anyone signed in: their own notifications, newest first. */
export function getNotifications(): Promise<Notification[]> {
  return call(
    "read",
    async (ctx) => {
      const db = await getDb(ctx.orgType);
      const { role, userId } = ctx.viewer;
      return db.notifications.filter((n) =>
        role === "parent"
          ? n.parentId === userId
          : role === "teacher"
            ? n.teacherId === userId
            : false,
      );
    },
    () => [],
  );
}

/** Anyone signed in: mark their own notifications as read. */
export function markNotificationsRead(): Promise<void> {
  return call("write", (ctx) =>
    mutate(ctx.orgType, (db) => {
      const { role, userId } = ctx.viewer;
      db.notifications.forEach((n) => {
        if (
          (role === "parent" && n.parentId === userId) ||
          (role === "teacher" && n.teacherId === userId)
        )
          n.read = true;
      });
    }),
  );
}

/* =====================================================================
 * Parent
 * ===================================================================== */

export interface ChildSummary {
  student: Student;
  group: Group;
  classTeacherName: string;
}

/** Parent: their approved children. Pending or rejected links show nothing. */
export function getChildren(): Promise<ChildSummary[]> {
  return call(
    "read",
    async (ctx) => {
      ensure(ctx.viewer.role === "parent");
      const db = await getDb(ctx.orgType);
      return parentStudentIds(db, ctx.viewer.userId).map((id) => {
        const student = db.students.find((s) => s.id === id)!;
        const group = db.groups.find((g) => g.id === student.groupId)!;
        return {
          student,
          group,
          classTeacherName:
            db.teachers.find((t) => t.id === group.classTeacherId)?.name ?? "",
        };
      });
    },
    () => [],
  );
}

export interface ParentHome {
  child: ChildSummary;
  attendance: {
    present: number;
    absent: number;
    late: number;
    schoolDays: number;
    percent: number;
  };
  homeworkDue: {
    assignment: HomeworkAssignment;
    submission: HomeworkSubmission;
  }[];
  latestMarks: { test: Test; marks: number }[];
  behaviour: { positive: number; attention: number };
  feed: Notification[];
  marksTrend: { label: string; percent: number }[];
}

/** Parent (own approved child only): everything on the home screen. */
export function getParentHome(studentId: string): Promise<ParentHome | null> {
  return call(
    "read",
    async (ctx) => {
      const db = await getDb(ctx.orgType);
      ensure(ctx.viewer.role === "parent" && canSeeStudent(db, ctx, studentId));
      const student = db.students.find((s) => s.id === studentId)!;
      const group = db.groups.find((g) => g.id === student.groupId)!;
      const monthStart = today().slice(0, 7);
      // The class register decides the day; subject periods are extra detail.
      const att = db.attendance.filter(
        (a) => a.studentId === studentId && a.date.startsWith(monthStart) && !a.subjectId,
      );
      const present = att.filter((a) => a.status === "present").length;
      const late = att.filter((a) => a.status === "late").length;
      const absent = att.filter((a) => a.status === "absent").length;

      const homeworkDue = db.homework
        .filter((h) => h.groupId === group.id && new Date(h.dueAt) > new Date())
        .map((assignment) => ({
          assignment,
          submission: db.submissions.find(
            (s) =>
              s.assignmentId === assignment.id && s.studentId === studentId,
          )!,
        }))
        .filter((x) => x.submission);

      // BACKEND: parents read only published results (an approved teacher review).
      const published = db.tests
        .filter((t) => t.groupId === group.id)
        .map((test) => ({
          test,
          copy: db.copies.find(
            (c) => c.testId === test.id && c.studentId === studentId,
          ),
        }))
        .filter(
          (x): x is { test: Test; copy: TestCopy } =>
            !!x.copy && publishedMarks(x.copy) !== null,
        )
        .sort((a, b) => b.test.date.localeCompare(a.test.date));

      const remarks = db.remarks.filter(
        (r) => r.studentId === studentId && r.visibleToParent,
      );
      const byRound = new Map<string, { sum: number; max: number }>();
      for (const { test, copy } of published) {
        const k = test.title.split(":")[0];
        const v = byRound.get(k) ?? { sum: 0, max: 0 };
        v.sum += publishedMarks(copy)!;
        v.max += test.totalMarks;
        byRound.set(k, v);
      }
      return {
        child: {
          student,
          group,
          classTeacherName:
            db.teachers.find((t) => t.id === group.classTeacherId)?.name ?? "",
        },
        attendance: {
          present,
          absent,
          late,
          schoolDays: att.length,
          percent: att.length
            ? Math.round(((present + late) / att.length) * 100)
            : 100,
        },
        homeworkDue,
        latestMarks: published
          .slice(0, 3)
          .map(({ test, copy }) => ({ test, marks: publishedMarks(copy)! })),
        behaviour: {
          positive: remarks.filter((r) => r.type === "positive").length,
          attention: remarks.filter((r) => r.type === "attention").length,
        },
        feed: db.notifications
          .filter(
            (n) =>
              n.parentId === ctx.viewer.userId && n.studentId === studentId,
          )
          .slice(0, 8),
        marksTrend: [...byRound.entries()].reverse().map(([label, v]) => ({
          label,
          percent: Math.round((v.sum / v.max) * 100),
        })),
      };
    },
    () => null,
  );
}

/* =====================================================================
 * Teacher
 * ===================================================================== */

export interface TeacherToday {
  copiesToReview: number;
  homeworkNeedsLook: number;
  attendanceNotMarked: Group[];
  meetingRequests: number;
  pendingParents: number;
  classes: {
    group: Group;
    subjects: SubjectId[];
    isClassTeacher: boolean;
    students: number;
  }[];
  /** The test with copies waiting, if any: shown as the first card. */
  reviewTest: {
    id: string;
    title: string;
    groupName: string;
    copies: number;
    needsLook: number;
  } | null;
  /** Homework with work waiting for the teacher. */
  homeworkToCheck: {
    id: string;
    title: string;
    groupName: string;
    needsLook: number;
    notSubmitted: number;
  }[];
  /** Teacher-only notes, e.g. "Aarav missed 3 homework this week". */
  notes: Notification[];
}

/** Teacher: the cards on their Today screen (their own groups only). */
export function getTeacherToday(): Promise<TeacherToday | null> {
  return call(
    "read",
    async (ctx) => {
      ensure(ctx.viewer.role === "teacher");
      const db = await getDb(ctx.orgType);
      const me = ctx.viewer.userId;
      const groupIds = teacherGroupIds(db, me);
      const myTests = db.tests
        .filter((t) => t.createdBy === me && t.status === "in_review")
        .map((t) => t.id);
      const myHomework = db.homework
        .filter((h) => h.createdBy === me)
        .map((h) => h.id);
      const classTeacherOf = db.groups.filter((g) => g.classTeacherId === me);
      const reviewT = db.tests
        .filter((t) => t.createdBy === me && t.status === "in_review")
        .sort((a, b) => b.date.localeCompare(a.date))[0];
      const reviewCopies = reviewT
        ? db.copies.filter(
            (c) => c.testId === reviewT.id && c.status !== "approved",
          )
        : [];
      return {
        reviewTest: reviewT
          ? {
              id: reviewT.id,
              title: reviewT.title,
              groupName: db.groups.find((g) => g.id === reviewT.groupId)!.name,
              copies: reviewCopies.length,
              needsLook: reviewCopies.filter(needsLook).length,
            }
          : null,
        homeworkToCheck: db.homework
          .filter((h) => h.createdBy === me)
          .map((h) => {
            const subs = db.submissions.filter((s) => s.assignmentId === h.id);
            return {
              id: h.id,
              title: h.title,
              groupName: db.groups.find((g) => g.id === h.groupId)!.name,
              needsLook: subs.filter((s) => s.status === "needs_teacher")
                .length,
              notSubmitted: subs.filter(
                (s) =>
                  s.status === "not_submitted" &&
                  new Date(h.dueAt) < new Date(),
              ).length,
            };
          })
          .filter((h) => h.needsLook > 0)
          .slice(0, 4),
        notes: db.notifications
          .filter((n) => n.teacherId === me && n.kind === "homework_pattern" && !n.read)
          .slice(0, 5),
        copiesToReview: db.copies.filter(
          (c) => myTests.includes(c.testId) && c.status === "ai_done",
        ).length,
        homeworkNeedsLook: db.submissions.filter(
          (s) =>
            myHomework.includes(s.assignmentId) && s.status === "needs_teacher",
        ).length,
        attendanceNotMarked: classTeacherOf.filter(
          (g) =>
            !db.attendance.some(
              (a) =>
                a.date === today() &&
                !a.subjectId &&
                db.students.find((s) => s.id === a.studentId)?.groupId === g.id,
            ),
        ),
        meetingRequests: db.meetings.filter(
          (m) => m.teacherId === me && m.status === "waiting",
        ).length,
        pendingParents: db.links.filter(
          (l) =>
            l.status === "pending" &&
            classTeacherOf.some(
              (g) =>
                db.students.find((s) => s.id === l.studentId)?.groupId === g.id,
            ),
        ).length,
        classes: groupIds.map((gid) => {
          const group = db.groups.find((g) => g.id === gid)!;
          return {
            group,
            subjects: db.assignments
              .filter((a) => a.teacherId === me && a.groupId === gid)
              .map((a) => a.subjectId),
            isClassTeacher: group.classTeacherId === me,
            students: db.students.filter(
              (s) => s.groupId === gid && s.status === "active",
            ).length,
          };
        }),
      };
    },
    () => null,
  );
}

/** Teacher (own groups) or admin: the students of a group, by roll number. */
export function getRoster(groupId: string): Promise<Student[]> {
  return call(
    "read",
    async (ctx) => {
      const db = await getDb(ctx.orgType);
      ensure(
        ctx.viewer.role === "admin" ||
          (ctx.viewer.role === "teacher" &&
            teacherGroupIds(db, ctx.viewer.userId).includes(groupId)),
      );
      return db.students
        .filter((s) => s.groupId === groupId && s.status === "active")
        .sort((a, b) => a.rollNo - b.rollNo);
    },
    () => [],
  );
}

/**
 * Teacher: save attendance once for a day and period. The class register (`subjectId`
 * null) is the class teacher's; a subject period is that subject teacher's.
 * Parents get one calm alert: for the register, when the child is absent or late; for a
 * period, only when the child missed that class although the register says they came.
 * Saving again never repeats an alert. Audited.
 */
export function saveAttendance(
  groupId: string,
  date: string,
  marks: Record<string, AttendanceStatus>,
  subjectId: SubjectId | null = null,
): Promise<{ absent: number; parentsAlerted: number }> {
  return call("write", (ctx) =>
    mutate(ctx.orgType, (db) => {
      ensure(
        ctx.viewer.role === "teacher" &&
          attendancePeriods(db, ctx.viewer.userId, groupId).includes(subjectId),
      );
      ensure(/^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today(), "invalid");
      const roster = db.students.filter((s) => s.groupId === groupId);
      ensure(
        Object.keys(marks).length > 0 &&
          Object.keys(marks).every((id) => roster.some((s) => s.id === id)) &&
          Object.values(marks).every((v) => v === "present" || v === "absent" || v === "late"),
        "invalid",
      );
      const period = (a: { subjectId?: SubjectId }) => (a.subjectId ?? null) === subjectId;
      db.attendance = db.attendance.filter(
        (a) => !(a.date === date && marks[a.studentId] && period(a)),
      );
      const alreadyTold = (studentId: string, kind: string) =>
        db.notifications.some(
          (n) =>
            n.studentId === studentId &&
            n.kind === kind &&
            n.params.date === date &&
            (subjectId === null || n.params.subject === subjectId),
        );
      let parentsAlerted = 0;
      for (const [studentId, status] of Object.entries(marks)) {
        const rec: AttendanceRecord = {
          studentId,
          date,
          status,
          markedBy: ctx.viewer.userId,
          ...(subjectId ? { subjectId } : {}),
        };
        db.attendance.push(rec);
        const before = db.notifications.length;
        if (subjectId === null) {
          if ((status === "absent" || status === "late") && !alreadyTold(studentId, status))
            notifyParents(db, studentId, { kind: status, params: { date }, href: "/parent/attendance" });
        } else if (status === "absent" && !alreadyTold(studentId, "absent_subject")) {
          // Absent for the whole day already? The parent was told once; no second alert.
          const register = db.attendance.find((a) => a.studentId === studentId && a.date === date && !a.subjectId);
          if (register?.status !== "absent")
            notifyParents(db, studentId, { kind: "absent_subject", params: { date, subject: subjectId }, href: "/parent/attendance" });
        }
        if (status === "absent") parentsAlerted += db.notifications.length - before;
      }
      const absent = Object.values(marks).filter((s) => s === "absent").length;
      audit(
        db,
        ctx,
        "attendance.save",
        `${db.groups.find((g) => g.id === groupId)!.name}${subjectId ? ` · ${subjectId}` : ""} · ${absent} absent`,
      );
      return { absent, parentsAlerted };
    }),
  );
}

/**
 * Teacher (who set the test): approve a copy with final marks. Only now can the
 * parent see the copy and marks, and they get a notification. Audited.
 */
export function approveTestCopy(
  copyId: string,
  marks: Record<number, number>,
  comment: string,
): Promise<TestCopy> {
  return call("write", (ctx) =>
    mutate(ctx.orgType, (db) => {
      const copy = db.copies.find((c) => c.id === copyId);
      ensure(copy, "not_found");
      const test = db.tests.find((t) => t.id === copy.testId)!;
      ensure(
        ctx.viewer.role === "teacher" && test.createdBy === ctx.viewer.userId,
      );
      for (const q of test.questions)
        ensure(
          marks[q.no] !== undefined &&
            marks[q.no] >= 0 &&
            marks[q.no] <= q.marks,
          "invalid",
        );
      copy.review = {
        marks,
        comment,
        approvedBy: ctx.viewer.userId,
        approvedAt: nowIso(),
      };
      copy.status = "approved";
      if (
        db.copies
          .filter((c) => c.testId === test.id)
          .every((c) => c.status === "approved")
      )
        test.status = "published";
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
      const changed = test.questions.filter(
        (q) =>
          marks[q.no] !== copy.ai.questions.find((x) => x.qNo === q.no)?.marks,
      ).length;
      audit(
        db,
        ctx,
        "test.approve",
        `${test.title} · ${db.students.find((s) => s.id === copy.studentId)!.name}${changed ? ` · ${changed} ✎` : ""}`,
      );
      return copy;
    }),
  );
}

/**
 * Teacher (who set the homework): excuse a submission (sick, leave). Cancels the
 * not-done alert; if it was already sent, the parent gets a short correction. Audited.
 */
export function excuseHomework(
  submissionId: string,
  reason: string,
): Promise<HomeworkSubmission> {
  return call("write", (ctx) =>
    mutate(ctx.orgType, (db) => {
      const sub = db.submissions.find((s) => s.id === submissionId);
      ensure(sub, "not_found");
      const hw = db.homework.find((h) => h.id === sub.assignmentId)!;
      ensure(
        ctx.viewer.role === "teacher" &&
          (hw.createdBy === ctx.viewer.userId ||
            db.groups.find((g) => g.id === hw.groupId)?.classTeacherId ===
              ctx.viewer.userId),
      );
      ensure(reason.trim().length > 0, "invalid");
      const wasAlerted = !!sub.notDoneAlertSent;
      sub.status = "excused";
      sub.excuseReason = reason.trim();
      sub.notDoneAlertSent = false;
      if (wasAlerted)
        notifyParents(db, sub.studentId, {
          kind: "homework_excused",
          params: { subject: hw.subjectId, title: hw.title },
          href: "/parent/homework",
        });
      audit(
        db,
        ctx,
        "homework.excuse",
        `${hw.title} · ${db.students.find((s) => s.id === sub.studentId)!.name}`,
      );
      return sub;
    }),
  );
}

/* =====================================================================
 * Admin
 * ===================================================================== */

export interface AdminDashboard {
  orgName: string;
  orgType: OrgType;
  students: number;
  teachers: number;
  invitedTeachers: number;
  parentsJoinedPercent: number;
  copiesCheckedThisMonth: number;
  pendingRequests: number;
  /** Pending requests whose admission number does not match a student. */
  mismatchedRequests: number;
  /** Classes or batches with no class teacher (nobody to approve their parents). */
  groupsWithoutClassTeacher: number;
  joinCode: string;
  aiCostThisMonthPaise: number;
  aiCapPaise: number;
  recentAudit: AuditEntry[];
}

/** Admin: the dashboard numbers for their organisation. */
export function getAdminDashboard(): Promise<AdminDashboard | null> {
  return call(
    "read",
    async (ctx) => {
      ensure(ctx.viewer.role === "admin");
      const db = await getDb(ctx.orgType);
      const active = db.students.filter((s) => s.status === "active");
      const joined = new Set(db.links.filter((l) => l.status === "approved").map((l) => l.studentId));
      const pending = db.links.filter((l) => l.status === "pending");
      const usage = db.aiUsage[db.aiUsage.length - 1];
      return {
        orgName: db.org.name,
        orgType: db.org.type,
        students: active.length,
        teachers: db.teachers.filter((t) => t.status === "active").length,
        invitedTeachers: db.teachers.filter((t) => t.status === "invited").length,
        parentsJoinedPercent: Math.round((active.filter((s) => joined.has(s.id)).length / Math.max(1, active.length)) * 100),
        copiesCheckedThisMonth: usage?.checks ?? 0,
        pendingRequests: pending.length,
        mismatchedRequests: pending.filter((l) => !db.students.some((s) => s.admissionNo.toUpperCase() === l.admissionNoEntered.toUpperCase())).length,
        groupsWithoutClassTeacher: db.groups.filter((g) => !g.classTeacherId).length,
        joinCode: db.org.joinCode,
        aiCostThisMonthPaise: usage?.costPaise ?? 0,
        aiCapPaise: usage?.capPaise ?? 0,
        recentAudit: db.audit.slice(0, 5).map((a) => ({ ...a })),
      };
    },
    () => null,
  );
}
