/**
 * Who may see what, plus small helpers shared by the data-layer files.
 * BACKEND: row-level security enforces these same rules in the database.
 */
import type { CallContext } from "./client";
import type { DemoDb, Notification, SubjectId, TestCopy } from "./types";
import { sumMarks } from "@/lib/fixtures/ids";
import { isoDay } from "@/lib/fixtures/rng";

export const nowIso = () => new Date().toISOString();
/** Today's date on the user's own calendar (India), not UTC. */
export const today = () => isoDay(new Date());
let seq = 0;
export const newId = (p: string) => `${p}-${Date.now().toString(36)}-${(seq++).toString(36)}`;

/* ---------- access helpers (BACKEND: row-level security does this) ---------- */

/**
 * The attendance a teacher may take for a group: `null` is the class register for the
 * whole day (class teacher only), a subject is that subject's period (its teacher).
 * A coaching batch has one subject, so it has only its register.
 */
export function attendancePeriods(db: DemoDb, teacherId: string, groupId: string): (SubjectId | null)[] {
  const g = db.groups.find((x) => x.id === groupId);
  if (!g) return [];
  const subjects = db.assignments.filter((a) => a.groupId === groupId && a.teacherId === teacherId).map((a) => a.subjectId);
  const isClassTeacher = g.classTeacherId === teacherId;
  if (g.kind === "batch") return isClassTeacher || subjects.length ? [null] : [];
  return [...(isClassTeacher ? [null] : []), ...subjects];
}

/** Students a parent may see: approved links only. */
export function parentStudentIds(db: DemoDb, parentId: string): string[] {
  return db.links.filter((l) => l.parentId === parentId && l.status === "approved").map((l) => l.studentId);
}
/** Groups a teacher may see: where they teach a subject or are class teacher. */
export function teacherGroupIds(db: DemoDb, teacherId: string): string[] {
  const ids = new Set(db.assignments.filter((a) => a.teacherId === teacherId).map((a) => a.groupId));
  db.groups.filter((g) => g.classTeacherId === teacherId).forEach((g) => ids.add(g.id));
  return [...ids];
}
export function canSeeStudent(db: DemoDb, ctx: CallContext, studentId: string): boolean {
  const s = db.students.find((x) => x.id === studentId);
  if (!s) return false;
  if (ctx.viewer.role === "admin") return true;
  if (ctx.viewer.role === "teacher") return teacherGroupIds(db, ctx.viewer.userId).includes(s.groupId);
  return parentStudentIds(db, ctx.viewer.userId).includes(studentId);
}
export function audit(db: DemoDb, ctx: CallContext, action: string, target: string) {
  const name =
    ctx.viewer.role === "teacher"
      ? db.teachers.find((t) => t.id === ctx.viewer.userId)?.name
      : ctx.viewer.role === "admin"
        ? db.admins.find((a) => a.id === ctx.viewer.userId)?.name
        : db.parents.find((p) => p.id === ctx.viewer.userId)?.name;
  db.audit.unshift({ id: newId("au"), actorName: name ?? "Unknown", actorRole: ctx.viewer.role, action, target, at: nowIso() });
}
export function notifyParents(db: DemoDb, studentId: string, n: Omit<Notification, "id" | "read" | "parentId" | "studentId" | "createdAt">) {
  for (const l of db.links.filter((x) => x.studentId === studentId && x.status === "approved")) {
    db.notifications.unshift({ ...n, id: newId("n"), parentId: l.parentId, studentId, createdAt: nowIso(), read: false });
  }
}

/** The published marks of a copy, or nothing if a teacher has not approved it. */
export function publishedMarks(copy: TestCopy): number | null {
  return copy.review ? sumMarks(copy) : null;
}

