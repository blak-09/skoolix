/**
 * Parent screens: marks, checked copies, attendance, homework upload, remarks,
 * sports, meetings and settings. Every function checks that the child belongs to
 * this parent through an APPROVED link (BACKEND: row-level security on parent_links).
 */
import { audit, canSeeStudent, newId, notifyParents, nowIso, publishedMarks, today } from "./access";
import { ApiError, call, ensure } from "./client";
import { getDb, mutate } from "./store";
import type {
  AlertChannels,
  AttendanceStatus,
  Consent,
  DataRequest,
  DemoDb,
  HomeworkAssignment,
  HomeworkSubmission,
  LeaveNote,
  MeetingRequest,
  QualityCheck,
  QuestionResult,
  Remark,
  SheetPage,
  SportsEntry,
  SubjectId,
  Test,
  Verdict,
} from "./types";
import { CONFIDENCE_THRESHOLD, COMPLETENESS_THRESHOLD } from "@/lib/ai-rules";
import { PRIVACY_NOTICE_VERSION } from "@/lib/fixtures/ids";

const teacherLabel = (db: DemoDb, id: string | null | undefined) => {
  const t = db.teachers.find((x) => x.id === id);
  return t ? `${t.title} ${t.name}` : "";
};

async function childDb(ctx: Parameters<Parameters<typeof call>[1]>[0], studentId: string) {
  const db = await getDb(ctx.orgType);
  ensure(ctx.viewer.role === "parent" && canSeeStudent(db, ctx, studentId));
  return db;
}

/* ---------- Marks ---------- */

export interface MarksRow {
  testId: string;
  title: string;
  subjectId: SubjectId;
  date: string;
  marks: number;
  max: number;
  copyId: string;
  teacher: string;
}
export interface ParentMarks {
  rows: MarksRow[];
  subjects: { subjectId: SubjectId; percent: number; tests: number }[];
}

/** Parent (own child): published test marks only. Tests still in review are not listed at all. */
export function getParentMarks(studentId: string): Promise<ParentMarks> {
  return call(
    "read",
    async (ctx) => {
      const db = await childDb(ctx, studentId);
      const student = db.students.find((s) => s.id === studentId)!;
      const rows: MarksRow[] = [];
      for (const test of db.tests.filter((t) => t.groupId === student.groupId)) {
        const copy = db.copies.find((c) => c.testId === test.id && c.studentId === studentId);
        const marks = copy ? publishedMarks(copy) : null;
        if (!copy || marks === null) continue; // BACKEND: only published_results are readable by parents
        rows.push({ testId: test.id, title: test.title, subjectId: test.subjectId, date: test.date, marks, max: test.totalMarks, copyId: copy.id, teacher: teacherLabel(db, copy.review!.approvedBy) });
      }
      rows.sort((a, b) => b.date.localeCompare(a.date));
      const bySubject = new Map<SubjectId, { sum: number; max: number; n: number }>();
      for (const r of rows) {
        const v = bySubject.get(r.subjectId) ?? { sum: 0, max: 0, n: 0 };
        bySubject.set(r.subjectId, { sum: v.sum + r.marks, max: v.max + r.max, n: v.n + 1 });
      }
      return { rows, subjects: [...bySubject.entries()].map(([subjectId, v]) => ({ subjectId, percent: Math.round((v.sum / v.max) * 100), tests: v.n })) };
    },
    () => ({ rows: [], subjects: [] }),
  );
}

/* ---------- Checked copy ---------- */

export interface CopyQuestion extends QuestionResult {
  prompt: string;
  /** The teacher's final mark. */
  final: number;
}
export interface CheckedCopy {
  copyId: string;
  studentId: string;
  studentName: string;
  test: Test;
  pages: SheetPage[];
  questions: CopyQuestion[];
  total: number;
  max: number;
  comment: string;
  approvedBy: string;
  approvedAt: string;
  changedByTeacher: number;
}

/** Parent (own child): a checked test copy, ONLY after the teacher approved it. Otherwise "not found". */
export function getCheckedCopy(copyId: string): Promise<CheckedCopy> {
  return call("read", async (ctx) => {
    const db = await getDb(ctx.orgType);
    const copy = db.copies.find((c) => c.id === copyId);
    // Same answer for "no such copy" and "not yours / not approved": nothing leaks.
    if (!copy || !copy.review || ctx.viewer.role !== "parent" || !canSeeStudent(db, ctx, copy.studentId)) throw new ApiError("not_found");
    const test = db.tests.find((t) => t.id === copy.testId)!;
    const questions: CopyQuestion[] = copy.ai.questions.map((q) => {
      const final = copy.review!.marks[q.qNo] ?? q.marks;
      const verdict: Verdict = q.verdict === "unanswered" ? "unanswered" : final >= q.max ? "correct" : final === 0 ? "wrong" : "partial";
      return { ...q, verdict, final, marks: final, prompt: test.questions.find((x) => x.no === q.qNo)?.prompt ?? "" };
    });
    return {
      copyId,
      studentId: copy.studentId,
      studentName: db.students.find((s) => s.id === copy.studentId)!.name,
      test,
      pages: copy.pages,
      questions,
      total: publishedMarks(copy)!,
      max: test.totalMarks,
      comment: copy.review.comment,
      approvedBy: teacherLabel(db, copy.review.approvedBy),
      approvedAt: copy.review.approvedAt,
      changedByTeacher: copy.ai.questions.filter((q) => (copy.review!.marks[q.qNo] ?? q.marks) !== q.marks).length,
    };
  });
}

/* ---------- Attendance ---------- */

export type DayMark = AttendanceStatus | "holiday" | "not_marked" | "future";
export interface AttendanceMonth {
  month: string;
  days: { date: string; mark: DayMark }[];
  present: number;
  absent: number;
  late: number;
  percent: number;
  leaveNotes: LeaveNote[];
}

/** Parent (own child): one month of attendance. Sundays are holidays. */
export function getAttendanceMonth(studentId: string, month: string): Promise<AttendanceMonth> {
  return call(
    "read",
    async (ctx) => {
      ensure(/^\d{4}-\d{2}$/.test(month), "invalid");
      const db = await childDb(ctx, studentId);
      const [y, m] = month.split("-").map(Number);
      const count = new Date(y, m, 0).getDate();
      const t = today();
      const days = Array.from({ length: count }, (_, i) => {
        const date = `${month}-${String(i + 1).padStart(2, "0")}`;
        const rec = db.attendance.find((a) => a.studentId === studentId && a.date === date && !a.subjectId);
        const mark: DayMark = rec ? rec.status : new Date(y, m - 1, i + 1).getDay() === 0 ? "holiday" : date > t ? "future" : "not_marked";
        return { date, mark };
      });
      const n = (s: AttendanceStatus) => days.filter((d) => d.mark === s).length;
      const marked = n("present") + n("absent") + n("late");
      return {
        month,
        days,
        present: n("present"),
        absent: n("absent"),
        late: n("late"),
        percent: marked ? Math.round(((n("present") + n("late")) / marked) * 100) : 100,
        leaveNotes: db.leaveNotes.filter((l) => l.studentId === studentId && (l.from.startsWith(month) || l.to.startsWith(month))),
      };
    },
    () => ({ month, days: [], present: 0, absent: 0, late: 0, percent: 0, leaveNotes: [] }),
  );
}

/** Parent (own child): tell the class teacher the child will be away. */
export function sendLeaveNote(studentId: string, from: string, to: string, reason: string): Promise<LeaveNote> {
  return call("write", async (ctx) => {
    await childDb(ctx, studentId);
    const text = reason.trim();
    ensure(/^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to) && from <= to && text.length >= 3 && text.length <= 300, "invalid");
    return mutate(ctx.orgType, (db) => {
      const note: LeaveNote = { id: newId("leave"), studentId, parentId: ctx.viewer.userId, from, to, reason: text, sentAt: nowIso() };
      db.leaveNotes.unshift(note);
      const group = db.groups.find((g) => g.id === db.students.find((s) => s.id === studentId)!.groupId)!;
      if (group.classTeacherId) db.notifications.unshift({ id: newId("n"), teacherId: group.classTeacherId, studentId, kind: "leave_note", params: { from, to }, createdAt: nowIso(), read: false, href: "/teacher/students" });
      db.notifications.unshift({ id: newId("n"), parentId: ctx.viewer.userId, studentId, kind: "leave_note", params: { from, to }, createdAt: nowIso(), read: true, href: "/parent/attendance" });
      audit(db, ctx, "leave_note.send", `${studentId} ${from}–${to}`);
      return note;
    });
  });
}

/* ---------- Homework ---------- */

export interface HomeworkItem {
  assignment: HomeworkAssignment;
  submission: HomeworkSubmission;
  teacher: string;
  /** The parent can upload now (not submitted yet, or asked to redo). */
  canUpload: boolean;
}

const uploadable = (s: HomeworkSubmission) => s.status === "not_submitted";

/** Parent (own child): homework with its status. AI details for a copy still with the teacher are NOT sent. */
export function getParentHomework(studentId: string): Promise<HomeworkItem[]> {
  return call(
    "read",
    async (ctx) => {
      const db = await childDb(ctx, studentId);
      const student = db.students.find((s) => s.id === studentId)!;
      return db.homework
        .filter((h) => h.groupId === student.groupId)
        .map((assignment) => {
          const submission = db.submissions.find((s) => s.assignmentId === assignment.id && s.studentId === studentId)!;
          // A result waiting for the teacher is not shown to the parent: strip the AI output.
          const safe: HomeworkSubmission = submission.status === "needs_teacher" ? { ...submission, ai: undefined, possibleCopyOf: undefined } : { ...submission, possibleCopyOf: undefined };
          return { assignment, submission: safe, teacher: teacherLabel(db, assignment.createdBy), canUpload: uploadable(submission) };
        })
        .filter((x) => x.submission)
        .sort((a, b) => b.assignment.dueAt.localeCompare(a.assignment.dueAt));
    },
    () => [],
  );
}

export interface UploadPage {
  source: "camera" | "gallery" | "sample";
  quality: QualityCheck;
}

/**
 * Parent in child mode: submit photos of homework. Bad photos never reach the AI.
 * Then the (fake) AI checks it: confident and complete → checked; otherwise → with the teacher.
 * BACKEND: files go to private storage; the check runs in a queue; cost is logged in ai_usage.
 */
export function submitHomework(submissionId: string, pages: UploadPage[], via: "parent" | "scan_corner" | "teacher_bulk" = "parent"): Promise<HomeworkSubmission> {
  return call("write", async (ctx) => {
    const db0 = await getDb(ctx.orgType);
    const sub0 = db0.submissions.find((s) => s.id === submissionId);
    // Parent: own approved child, child mode. Teacher (scan corner, bulk upload): own groups only.
    const roleOk = via === "parent" ? ctx.viewer.role === "parent" : ctx.viewer.role === "teacher";
    ensure(sub0 && roleOk && canSeeStudent(db0, ctx, sub0.studentId), "not_found");
    ensure(uploadable(sub0), "invalid");
    ensure(pages.length >= 1 && pages.length <= 6, "invalid");
    // Quality gate on the server too: never trust the browser's check alone.
    ensure(pages.every((p) => !p.quality.blurry && !p.quality.dark && !p.quality.cropped), "invalid");
    const { makeAttempt } = await import("@/lib/fixtures/sheets");
    const { createRng } = await import("@/lib/fixtures/rng");

    return mutate(ctx.orgType, (db) => {
      const sub = db.submissions.find((s) => s.id === submissionId)!;
      const hw = db.homework.find((h) => h.id === sub.assignmentId)!;
      const student = db.students.find((s) => s.id === sub.studentId)!;
      const group = db.groups.find((g) => g.id === student.groupId)!;
      const late = Date.now() > new Date(hw.dueAt).getTime() + hw.graceMinutes * 60000;
      sub.attemptNo += sub.submittedAt ? 1 : 0;
      sub.submittedAt = nowIso();
      sub.submittedVia = via;

      const usage = db.aiUsage[db.aiUsage.length - 1];
      const capReached = usage && usage.costPaise >= usage.capPaise;
      const rng = createRng([...submissionId].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) + Date.now() % 1000);
      const { page, ai } = makeAttempt({
        rng,
        id: `${sub.id}-a${sub.attemptNo}`,
        questions: hw.questions.map((q) => ({ prompt: q.prompt, answer: q.answer, marks: q.marks, wrong: q.sampleMistake?.answer ?? "?", feedback: q.sampleMistake?.feedback ?? "Check this step again." })),
        skill: 0.8,
        style: "neat",
        header: `${student.name.split(" ")[0]} · ${group.name}`,
        checkedAt: nowIso(),
      });
      sub.pages = pages.map((_, i) => ({ ...page, id: `${page.id}-${i + 1}`, pageNo: i + 1 }));

      if (hw.checkMode === "teacher_only" || capReached) {
        // No AI: the teacher checks it. A reached cap never fails silently.
        sub.status = "needs_teacher";
        sub.ai = capReached ? { ...ai, questions: [], flagReason: "cap_reached", costPaise: 0 } : undefined;
      } else {
        sub.ai = ai;
        if (usage) {
          usage.checks += 1;
          usage.costPaise += ai.costPaise;
        }
        const sure = ai.confidence >= CONFIDENCE_THRESHOLD && ai.completeness >= COMPLETENESS_THRESHOLD;
        if (sure) {
          const wrong = ai.questions.find((q) => q.verdict !== "correct");
          sub.status = late ? "late" : "checked";
          sub.result = { marks: ai.total, max: ai.max, feedback: wrong ? `Q${wrong.qNo}: ${wrong.feedback}` : "All correct. Well done!", source: "ai", at: nowIso() };
          notifyParents(db, student.id, { kind: "homework_checked", params: { subject: hw.subjectId, title: hw.title, marks: ai.total, max: ai.max }, href: "/parent/homework" });
        } else {
          sub.status = "needs_teacher";
          sub.ai = { ...ai, flagReason: "low_confidence" };
        }
      }
      audit(db, ctx, "homework.submit", `${hw.title} · ${student.name}`);
      const safe = { ...sub };
      // Parents never see an AI result that is still waiting for the teacher.
      if (safe.status === "needs_teacher" && ctx.viewer.role === "parent") delete safe.ai;
      return safe;
    });
  });
}

/* ---------- Remarks, sports ---------- */

export interface RemarkView extends Remark {
  teacher: string;
}

/** Parent (own child): remarks the teacher chose to show to parents. Hidden remarks are never sent. */
export function getParentRemarks(studentId: string): Promise<RemarkView[]> {
  return call(
    "read",
    async (ctx) => {
      const db = await childDb(ctx, studentId);
      return db.remarks
        .filter((r) => r.studentId === studentId && r.visibleToParent)
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((r) => ({ ...r, teacher: teacherLabel(db, r.teacherId) }));
    },
    () => [],
  );
}

/** Parent (own child): sports entries and certificates. */
export function getParentSports(studentId: string): Promise<SportsEntry[]> {
  return call(
    "read",
    async (ctx) => {
      const db = await childDb(ctx, studentId);
      return db.sports.filter((s) => s.studentId === studentId).sort((a, b) => b.date.localeCompare(a.date));
    },
    () => [],
  );
}

/* ---------- Meetings ---------- */

export interface MeetingView extends MeetingRequest {
  teacher: string;
}
export interface ParentMeetings {
  meetings: MeetingView[];
  teachers: { id: string; name: string; subjects: SubjectId[]; isClassTeacher: boolean }[];
}

/** Parent (own child): their meeting requests and the teachers they can ask. */
export function getParentMeetings(studentId: string): Promise<ParentMeetings> {
  return call(
    "read",
    async (ctx) => {
      const db = await childDb(ctx, studentId);
      const group = db.groups.find((g) => g.id === db.students.find((s) => s.id === studentId)!.groupId)!;
      const ids = new Set(db.assignments.filter((a) => a.groupId === group.id).map((a) => a.teacherId));
      if (group.classTeacherId) ids.add(group.classTeacherId);
      const teachers = [...ids].map((id) => ({
        id,
        name: teacherLabel(db, id),
        subjects: db.assignments.filter((a) => a.groupId === group.id && a.teacherId === id).map((a) => a.subjectId),
        isClassTeacher: group.classTeacherId === id,
      }));
      teachers.sort((a, b) => Number(b.isClassTeacher) - Number(a.isClassTeacher));
      return {
        meetings: db.meetings
          .filter((m) => m.studentId === studentId && m.parentId === ctx.viewer.userId)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((m) => ({ ...m, teacher: teacherLabel(db, m.teacherId) })),
        teachers,
      };
    },
    () => ({ meetings: [], teachers: [] }),
  );
}

/** Parent (own child): ask one of the child's teachers for a meeting. */
export function requestMeeting(studentId: string, teacherId: string, reason: string, slot: string): Promise<MeetingRequest> {
  return call("write", async (ctx) => {
    const db0 = await childDb(ctx, studentId);
    const group = db0.groups.find((g) => g.id === db0.students.find((s) => s.id === studentId)!.groupId)!;
    const teachesChild = group.classTeacherId === teacherId || db0.assignments.some((a) => a.groupId === group.id && a.teacherId === teacherId);
    ensure(teachesChild, "forbidden");
    ensure(reason.trim().length >= 3 && reason.length <= 300 && slot.trim().length >= 2 && slot.length <= 80, "invalid");
    return mutate(ctx.orgType, (db) => {
      const m: MeetingRequest = { id: newId("m"), studentId, parentId: ctx.viewer.userId, teacherId, reason: reason.trim(), preferredSlot: slot.trim(), status: "waiting", createdAt: nowIso() };
      db.meetings.unshift(m);
      db.notifications.unshift({ id: newId("n"), teacherId, studentId, kind: "meeting", params: { status: "waiting" }, createdAt: nowIso(), read: false, href: "/teacher/meetings" });
      audit(db, ctx, "meeting.request", `${studentId} → ${teacherId}`);
      return m;
    });
  });
}

/* ---------- Settings, consent and data rights ---------- */

export interface ParentSettings {
  name: string;
  phoneMasked: string;
  channels: AlertChannels;
  consents: Consent[];
  noticeVersion: string;
  requests: DataRequest[];
}

const mask = (phone: string) => phone.replace(/\d(?=[\d ]{4})/g, "•");

/** Parent: their own settings. */
export function getParentSettings(): Promise<ParentSettings> {
  return call("read", async (ctx) => {
    ensure(ctx.viewer.role === "parent");
    const db = await getDb(ctx.orgType);
    const p = db.parents.find((x) => x.id === ctx.viewer.userId)!;
    return {
      name: p.name,
      phoneMasked: mask(p.phone),
      channels: p.channels,
      consents: db.consents.filter((c) => c.parentId === p.id),
      noticeVersion: PRIVACY_NOTICE_VERSION,
      requests: db.dataRequests.filter((r) => r.parentId === p.id),
    };
  });
}

/** Parent: choose alert channels. In-app always stays on. WhatsApp needs consent, which is recorded. */
export function updateAlertChannels(channels: AlertChannels): Promise<AlertChannels> {
  return call("write", (ctx) => {
    ensure(ctx.viewer.role === "parent");
    return mutate(ctx.orgType, (db) => {
      const p = db.parents.find((x) => x.id === ctx.viewer.userId)!;
      const next = { ...channels, inApp: true };
      if (next.whatsapp !== p.channels.whatsapp) {
        db.consents.push({ parentId: p.id, scope: "whatsapp_alerts", noticeVersion: PRIVACY_NOTICE_VERSION, accepted: next.whatsapp, at: nowIso() });
        audit(db, ctx, next.whatsapp ? "consent.whatsapp.give" : "consent.whatsapp.withdraw", p.id);
      }
      p.channels = next;
      audit(db, ctx, "settings.alert_channels", p.id);
      return next;
    });
  });
}

/** Parent: ask for a copy of their data, or withdraw consent. The school answers within 30 days. */
export function createDataRequest(kind: DataRequest["kind"]): Promise<DataRequest> {
  return call("write", (ctx) => {
    ensure(ctx.viewer.role === "parent");
    return mutate(ctx.orgType, (db) => {
      const open = db.dataRequests.find((r) => r.parentId === ctx.viewer.userId && r.kind === kind && r.status !== "done");
      if (open) return open; // one open request of each kind is enough
      const r: DataRequest = { id: newId("dr"), parentId: ctx.viewer.userId, kind, status: "received", requestedAt: nowIso() };
      db.dataRequests.unshift(r);
      if (kind === "withdraw_consent") db.consents.push({ parentId: ctx.viewer.userId, scope: "privacy_notice", noticeVersion: PRIVACY_NOTICE_VERSION, accepted: false, at: nowIso() });
      audit(db, ctx, kind === "export" ? "data_export.request" : "consent.withdraw", ctx.viewer.userId);
      return r;
    });
  });
}
