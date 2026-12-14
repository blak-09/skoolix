/**
 * School admin and centre owner: students and CSV import, teachers and their
 * classes, classes or batches, branding, alert rules, reports and the audit log.
 * Every function here is for the admin of this organisation only
 * (BACKEND: row-level security plus a role check on memberships).
 */
import { audit, newId, nowIso } from "./access";
import { isMobile, normalisePhone } from "./auth";
import { ApiError, call, ensure, type CallContext } from "./client";
import { getDb, mutate } from "./store";
import type {
  AiUsageMonth,
  AlertSettings,
  AuditEntry,
  DemoDb,
  Group,
  Organisation,
  Student,
  SubjectId,
  Teacher,
} from "./types";
import { THEME_IDS } from "@/lib/theme/palette";
import {
  checkStudentRows,
  classLevelOf,
  normaliseGroupName,
  parseStudentCsv,
  type CsvRow,
  type RowProblem,
} from "@/server/csv/students";

const isAdmin = (ctx: CallContext) => ctx.viewer.role === "admin";
const groupName = (db: DemoDb, id: string) =>
  db.groups.find((g) => g.id === id)?.name ?? "";
const byName = <T extends { name: string }>(a: T, b: T) =>
  a.name.localeCompare(b.name, "en", { numeric: true });
const byGroup = (a: Group, b: Group) =>
  a.classLevel - b.classLevel ||
  a.name.localeCompare(b.name, "en", { numeric: true });

/* ---------- Students ---------- */

export type LinkState = "linked" | "pending" | "none";

export interface AdminStudentRow {
  student: Student;
  group: Group;
  link: LinkState;
}

/** Admin: every active student with their class and whether a parent has joined. */
export function getAdminStudents(): Promise<{
  rows: AdminStudentRow[];
  groups: Group[];
}> {
  return call(
    "read",
    async (ctx) => {
      ensure(isAdmin(ctx));
      const db = await getDb(ctx.orgType);
      const rows = db.students
        .filter((s) => s.status === "active")
        .map((student) => {
          const links = db.links.filter((l) => l.studentId === student.id);
          const link: LinkState = links.some((l) => l.status === "approved")
            ? "linked"
            : links.some((l) => l.status === "pending")
              ? "pending"
              : "none";
          return {
            student,
            group: db.groups.find((g) => g.id === student.groupId)!,
            link,
          };
        })
        .sort(
          (a, b) =>
            byGroup(a.group, b.group) || a.student.rollNo - b.student.rollNo,
        );
      return { rows, groups: [...db.groups].sort(byGroup) };
    },
    () => ({ rows: [], groups: [] }),
  );
}

export interface ImportPreview {
  /** A problem with the whole file ("csv.missing_columns"), or null. */
  fatal: string | null;
  totalRows: number;
  ready: CsvRow[];
  problems: RowProblem[];
  alreadyInSystem: { line: number; admissionNo: string }[];
  missingGroups: string[];
}

function checkCsv(
  db: DemoDb,
  text: string,
  createMissingGroups: boolean,
): ImportPreview {
  const parsed = parseStudentCsv(text);
  if (parsed.fatal)
    return {
      fatal: parsed.fatal,
      totalRows: 0,
      ready: [],
      problems: [],
      alreadyInSystem: [],
      missingGroups: [],
    };
  const report = checkStudentRows(parsed.rows, {
    existingAdmissionNos: new Set(db.students.map((s) => s.admissionNo)),
    existingGroups: new Set(db.groups.map((g) => g.name)),
    createMissingGroups,
  });
  return { fatal: null, ...report };
}

/** Admin: check a CSV file. Nothing is saved. */
export function previewStudentImport(
  text: string,
  createMissingGroups: boolean,
): Promise<ImportPreview> {
  return call("read", async (ctx) => {
    ensure(isAdmin(ctx));
    return checkCsv(await getDb(ctx.orgType), text, createMissingGroups);
  });
}

export interface ImportResult {
  added: number;
  groupsCreated: number;
  skipped: number;
}

/**
 * Admin: import only the good rows of a CSV, all together. The file is checked
 * again here (never trust the preview), so a bad row is never saved.
 */
export function importStudents(
  text: string,
  createMissingGroups: boolean,
): Promise<ImportResult> {
  return call("write", async (ctx) => {
    ensure(isAdmin(ctx));
    return mutate(ctx.orgType, (db) => {
      const report = checkCsv(db, text, createMissingGroups);
      if (report.fatal || report.ready.length === 0)
        throw new ApiError("invalid", report.fatal ?? "nothing_to_import");

      let groupsCreated = 0;
      const groupByName = new Map(
        db.groups.map((g) => [g.name.toLowerCase(), g]),
      );
      for (const name of report.missingGroups) {
        if (!report.ready.some((r) => r.groupName === name)) continue;
        const g: Group = {
          id: newId("g"),
          orgId: db.org.id,
          kind: db.org.type === "school" ? "section" : "batch",
          name,
          classLevel: classLevelOf(name) ?? levelFromBatchName(name),
          classTeacherId: null,
        };
        db.groups.push(g);
        groupByName.set(name.toLowerCase(), g);
        groupsCreated++;
      }

      for (const r of report.ready) {
        const g = groupByName.get(r.groupName.toLowerCase())!;
        const taken = new Set(
          db.students.filter((s) => s.groupId === g.id).map((s) => s.rollNo),
        );
        const wanted =
          r.rollNo && /^\d{1,4}$/.test(r.rollNo) ? Number(r.rollNo) : NaN;
        let roll =
          Number.isFinite(wanted) && !taken.has(wanted)
            ? wanted
            : Math.max(0, ...taken) + 1;
        while (taken.has(roll)) roll++;
        db.students.push({
          id: newId("s"),
          orgId: db.org.id,
          groupId: g.id,
          name: r.name,
          admissionNo: r.admissionNo,
          rollNo: roll,
          status: "active",
        });
      }
      audit(db, ctx, "students.import", `${report.ready.length}`);
      return {
        added: report.ready.length,
        groupsCreated,
        skipped: report.problems.length + report.alreadyInSystem.length,
      };
    });
  });
}

function levelFromBatchName(name: string): number {
  const m = name.match(/\b(\d{1,2})\b/);
  const n = m ? Number(m[1]) : 0;
  return n >= 1 && n <= 12 ? n : 0;
}

/* ---------- Teachers ---------- */

export interface AdminTeacherRow {
  teacher: Teacher;
  teaches: { group: Group; subjectId: SubjectId }[];
  classTeacherOf: Group[];
}

export interface AdminTeachers {
  rows: AdminTeacherRow[];
  groups: Group[];
  subjects: SubjectId[];
}

/** Admin: teachers with what they teach. Phone numbers stay out of the list. */
export function getAdminTeachers(): Promise<AdminTeachers> {
  return call(
    "read",
    async (ctx) => {
      ensure(isAdmin(ctx));
      const db = await getDb(ctx.orgType);
      const group = (id: string) => db.groups.find((g) => g.id === id)!;
      const rows = db.teachers
        .filter((t) => t.status !== "disabled")
        .map((teacher) => ({
          teacher,
          teaches: db.assignments
            .filter((a) => a.teacherId === teacher.id)
            .map((a) => ({ group: group(a.groupId), subjectId: a.subjectId }))
            .sort((a, b) => byGroup(a.group, b.group)),
          classTeacherOf: db.groups
            .filter((g) => g.classTeacherId === teacher.id)
            .sort(byGroup),
        }))
        .sort((a, b) =>
          a.teacher.status === b.teacher.status
            ? byName(a.teacher, b.teacher)
            : a.teacher.status === "invited"
              ? 1
              : -1,
        );
      return {
        rows,
        groups: [...db.groups].sort(byGroup),
        subjects: db.subjects.map((s) => s.id),
      };
    },
    () => ({ rows: [], groups: [], subjects: [] }),
  );
}

/** Admin: invite a teacher by phone. They join with an OTP (BACKEND: sends the invite). */
export function inviteTeacher(
  name: string,
  phone: string,
  title: Teacher["title"],
): Promise<Teacher> {
  return call("write", async (ctx) => {
    ensure(isAdmin(ctx));
    const clean = name.trim().replace(/\s+/g, " ");
    if (clean.length < 2 || clean.length > 80)
      throw new ApiError("invalid", "name");
    if (!isMobile(phone)) throw new ApiError("invalid", "phone");
    return mutate(ctx.orgType, (db) => {
      const digits = normalisePhone(phone);
      if (db.teachers.some((t) => normalisePhone(t.phone) === digits))
        throw new ApiError("invalid", "duplicate");
      const teacher: Teacher = {
        id: newId("t"),
        orgId: db.org.id,
        name: clean,
        phone: `${digits.slice(0, 5)} ${digits.slice(5)}`,
        title,
        status: "invited",
      };
      db.teachers.push(teacher);
      audit(db, ctx, "teacher.invite", clean);
      return teacher;
    });
  });
}

/** Admin: this teacher now teaches this subject to this class (one teacher per class and subject). */
export function assignTeacher(
  teacherId: string,
  groupId: string,
  subjectId: SubjectId,
): Promise<void> {
  return call("write", async (ctx) => {
    ensure(isAdmin(ctx));
    return mutate(ctx.orgType, (db) => {
      const t = db.teachers.find(
        (x) => x.id === teacherId && x.status !== "disabled",
      );
      const g = db.groups.find((x) => x.id === groupId);
      if (!t || !g || !db.subjects.some((s) => s.id === subjectId))
        throw new ApiError("not_found");
      db.assignments = db.assignments.filter(
        (a) => !(a.groupId === groupId && a.subjectId === subjectId),
      );
      db.assignments.push({ teacherId, groupId, subjectId });
      audit(db, ctx, "teacher.assign", `${t.name} · ${g.name} · ${subjectId}`);
    });
  });
}

/** Admin: take a class and subject away from a teacher. */
export function unassignTeacher(
  teacherId: string,
  groupId: string,
  subjectId: SubjectId,
): Promise<void> {
  return call("write", async (ctx) => {
    ensure(isAdmin(ctx));
    return mutate(ctx.orgType, (db) => {
      const before = db.assignments.length;
      db.assignments = db.assignments.filter(
        (a) =>
          !(
            a.teacherId === teacherId &&
            a.groupId === groupId &&
            a.subjectId === subjectId
          ),
      );
      if (db.assignments.length === before) throw new ApiError("not_found");
      audit(
        db,
        ctx,
        "teacher.unassign",
        `${db.teachers.find((t) => t.id === teacherId)?.name ?? ""} · ${groupName(db, groupId)} · ${subjectId}`,
      );
    });
  });
}

/** Admin: set (or clear) the class teacher, who approves parents and sees the not-done pattern notes. */
export function setClassTeacher(
  groupId: string,
  teacherId: string | null,
): Promise<void> {
  return call("write", async (ctx) => {
    ensure(isAdmin(ctx));
    return mutate(ctx.orgType, (db) => {
      const g = db.groups.find((x) => x.id === groupId);
      if (!g) throw new ApiError("not_found");
      const t = teacherId
        ? db.teachers.find((x) => x.id === teacherId && x.status !== "disabled")
        : null;
      if (teacherId && !t) throw new ApiError("not_found");
      g.classTeacherId = teacherId;
      audit(db, ctx, "group.class_teacher", `${g.name} · ${t?.name ?? "—"}`);
    });
  });
}

/* ---------- Classes and batches ---------- */

export interface AdminGroupRow {
  group: Group;
  students: number;
  classTeacher: Teacher | null;
  subjects: { subjectId: SubjectId; teacher: Teacher | null }[];
}

/** Admin: classes (sections) or batches, with counts and who teaches what. */
export function getAdminGroups(): Promise<{
  rows: AdminGroupRow[];
  teachers: Teacher[];
  kind: Group["kind"];
}> {
  return call(
    "read",
    async (ctx) => {
      ensure(isAdmin(ctx));
      const db = await getDb(ctx.orgType);
      const teacher = (id: string | null | undefined) =>
        db.teachers.find((t) => t.id === id) ?? null;
      const rows = [...db.groups].sort(byGroup).map((group) => ({
        group,
        students: db.students.filter(
          (s) => s.groupId === group.id && s.status === "active",
        ).length,
        classTeacher: teacher(group.classTeacherId),
        subjects: db.assignments
          .filter((a) => a.groupId === group.id)
          .map((a) => ({
            subjectId: a.subjectId,
            teacher: teacher(a.teacherId),
          })),
      }));
      return {
        rows,
        teachers: db.teachers
          .filter((t) => t.status !== "disabled")
          .sort(byName),
        kind: db.org.type === "school" ? "section" : "batch",
      };
    },
    () => ({ rows: [], teachers: [], kind: "section" }),
  );
}

export interface NewGroup {
  name: string;
  classLevel: number;
  /** Batches only. */
  schedule?: string;
}

/** Admin: add a class section ("8 C") or a batch. Names are unique. */
export function createGroup(input: NewGroup): Promise<Group> {
  return call("write", async (ctx) => {
    ensure(isAdmin(ctx));
    return mutate(ctx.orgType, (db) => {
      const kind = db.org.type === "school" ? "section" : "batch";
      const name =
        kind === "section"
          ? normaliseGroupName(input.name)
          : input.name.trim().replace(/\s+/g, " ");
      if (name.length < 1 || name.length > 60)
        throw new ApiError("invalid", "name");
      if (
        !Number.isInteger(input.classLevel) ||
        input.classLevel < 1 ||
        input.classLevel > 12
      )
        throw new ApiError("invalid", "level");
      if (kind === "section" && classLevelOf(name) !== input.classLevel)
        throw new ApiError("invalid", "name");
      if (db.groups.some((g) => g.name.toLowerCase() === name.toLowerCase()))
        throw new ApiError("invalid", "duplicate");
      const group: Group = {
        id: newId("g"),
        orgId: db.org.id,
        kind,
        name,
        classLevel: input.classLevel,
        classTeacherId: null,
      };
      const schedule = input.schedule?.trim();
      if (kind === "batch" && schedule) group.schedule = schedule.slice(0, 80);
      db.groups.push(group);
      audit(db, ctx, "group.create", name);
      return group;
    });
  });
}

/* ---------- Branding ---------- */

export interface BrandingInput {
  name: string;
  city: string;
  themeId: string;
  /** A data URL, or null to remove the logo. Undefined keeps it. */
  logo?: string | null;
}

export const LOGO_MAX_CHARS = 400_000;
const LOGO_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

/** Admin: name, city, logo and colour. The colour themes the whole site and app. */
export function updateBranding(input: BrandingInput): Promise<Organisation> {
  return call("write", async (ctx) => {
    ensure(isAdmin(ctx));
    const name = input.name.trim().replace(/\s+/g, " ");
    const city = input.city.trim().replace(/\s+/g, " ");
    if (name.length < 2 || name.length > 80)
      throw new ApiError("invalid", "name");
    if (city.length < 2 || city.length > 60)
      throw new ApiError("invalid", "city");
    if (!(THEME_IDS as string[]).includes(input.themeId))
      throw new ApiError("invalid", "theme");
    if (
      input.logo &&
      (input.logo.length > LOGO_MAX_CHARS || !LOGO_RE.test(input.logo))
    )
      throw new ApiError("invalid", "logo");
    return mutate(ctx.orgType, (db) => {
      db.org.name = name;
      db.org.city = city;
      db.org.themeId = input.themeId;
      db.org.initials = initialsOf(name);
      if (input.logo === null) delete db.org.logo;
      else if (input.logo) db.org.logo = input.logo;
      audit(db, ctx, "branding.change", `${name} · ${input.themeId}`);
      return { ...db.org };
    });
  });
}

export function initialsOf(name: string): string {
  const words = name.split(" ").filter((w) => /^[\p{L}]/u.test(w));
  return (
    (words[0]?.[0] ?? "") + (words[1]?.[0] ?? words[0]?.[1] ?? "")
  ).toUpperCase();
}

/* ---------- Alert rules ---------- */

/** Admin: the organisation's alert rules. */
export function getAlertSettings(): Promise<AlertSettings | null> {
  return call(
    "read",
    async (ctx) => {
      ensure(isAdmin(ctx));
      return structuredClone((await getDb(ctx.orgType)).alertSettings);
    },
    () => null,
  );
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const inRange = (n: number, lo: number, hi: number) =>
  Number.isInteger(n) && n >= lo && n <= hi;

/** Admin: save alert rules. In-app alerts can never be turned off. */
export function updateAlertSettings(s: AlertSettings): Promise<AlertSettings> {
  return call("write", async (ctx) => {
    ensure(isAdmin(ctx));
    if (!inRange(s.reminderHoursBefore, 0, 12))
      throw new ApiError("invalid", "reminder");
    if (!inRange(s.graceMinutes, 0, 240))
      throw new ApiError("invalid", "grace");
    if (!inRange(s.weeklyCapPerChild, 1, 7))
      throw new ApiError("invalid", "cap");
    if (!inRange(s.missesBeforeTeacherTold, 1, 7))
      throw new ApiError("invalid", "misses");
    if (
      !HHMM.test(s.quietHours.from) ||
      !HHMM.test(s.quietHours.to) ||
      s.quietHours.from === s.quietHours.to
    )
      throw new ApiError("invalid", "quiet");
    return mutate(ctx.orgType, (db) => {
      db.alertSettings = {
        reminderHoursBefore: s.reminderHoursBefore,
        graceMinutes: s.graceMinutes,
        weeklyCapPerChild: s.weeklyCapPerChild,
        missesBeforeTeacherTold: s.missesBeforeTeacherTold,
        quietHours: { from: s.quietHours.from, to: s.quietHours.to },
        channels: {
          inApp: true,
          whatsapp: !!s.channels.whatsapp,
          sms: !!s.channels.sms,
          email: !!s.channels.email,
        },
      };
      audit(
        db,
        ctx,
        "settings.alerts",
        `${s.quietHours.from}–${s.quietHours.to}`,
      );
      return structuredClone(db.alertSettings);
    });
  });
}

/* ---------- Reports ---------- */

export interface AdminReports {
  joined: { group: Group; students: number; joined: number; pending: number }[];
  homework: {
    group: Group;
    due: number;
    done: number;
    notDone: number;
    excused: number;
  }[];
  ai: {
    months: AiUsageMonth[];
    thisMonth: AiUsageMonth | null;
    /** Paise per check this month (0 when no checks). */
    costPerCheckPaise: number;
    /** 0–100. */
    capPercent: number;
    /** Share of checks sent to a teacher, 0–100. */
    teacherPercent: number;
  };
}

const DONE = new Set([
  "submitted",
  "checking",
  "checked",
  "needs_teacher",
  "late",
]);

/** Admin: parents joined, homework completion by class, AI usage and cost. */
export function getAdminReports(
  now = new Date(),
): Promise<AdminReports | null> {
  return call(
    "read",
    async (ctx) => {
      ensure(isAdmin(ctx));
      const db = await getDb(ctx.orgType);
      const groups = [...db.groups].sort(byGroup);
      const joined = groups.map((group) => {
        const ids = db.students
          .filter((s) => s.groupId === group.id && s.status === "active")
          .map((s) => s.id);
        const st = (id: string, status: string) =>
          db.links.some((l) => l.studentId === id && l.status === status);
        const linked = ids.filter((id) => st(id, "approved"));
        return {
          group,
          students: ids.length,
          joined: linked.length,
          pending: ids.filter((id) => !linked.includes(id) && st(id, "pending"))
            .length,
        };
      });
      const homework = groups.map((group) => {
        const hwIds = new Set(
          db.homework
            .filter(
              (h) =>
                h.groupId === group.id &&
                new Date(h.dueAt).getTime() + h.graceMinutes * 60_000 <
                  now.getTime(),
            )
            .map((h) => h.id),
        );
        const subs = db.submissions.filter((s) => hwIds.has(s.assignmentId));
        return {
          group,
          due: subs.length,
          done: subs.filter((s) => DONE.has(s.status)).length,
          notDone: subs.filter((s) => s.status === "not_submitted").length,
          excused: subs.filter((s) => s.status === "excused").length,
        };
      });
      const months = db.aiUsage.map((m) => ({ ...m }));
      const thisMonth = months[months.length - 1] ?? null;
      return {
        joined,
        homework,
        ai: {
          months,
          thisMonth,
          costPerCheckPaise:
            thisMonth && thisMonth.checks
              ? thisMonth.costPaise / thisMonth.checks
              : 0,
          capPercent:
            thisMonth && thisMonth.capPaise
              ? Math.round((thisMonth.costPaise / thisMonth.capPaise) * 100)
              : 0,
          teacherPercent:
            thisMonth && thisMonth.checks
              ? Math.round((thisMonth.sentToTeacher / thisMonth.checks) * 100)
              : 0,
        },
      };
    },
    () => null,
  );
}

/* ---------- Audit log ---------- */

/** Admin: who did what and when, newest first. Read-only: nothing here can change it. */
export function getAuditLog(): Promise<AuditEntry[]> {
  return call(
    "read",
    async (ctx) => {
      ensure(isAdmin(ctx));
      return (await getDb(ctx.orgType)).audit.map((a) => ({ ...a }));
    },
    () => [],
  );
}

/** Admin: the join code and organisation details for the printable parent letter. */
export function getParentLetter(): Promise<{ org: Organisation; at: string }> {
  return call("read", async (ctx) => {
    ensure(isAdmin(ctx));
    return { org: { ...(await getDb(ctx.orgType)).org }, at: nowIso() };
  });
}
