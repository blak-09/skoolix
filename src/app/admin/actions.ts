"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { inArea, currentYearId } from "@/lib/area";
import { dbErrorKey, type ActionState } from "@/lib/action-state";
import { isHexColor } from "@/lib/color";
import { commitStudentImport, previewStudentImport } from "@/lib/data/import-students";
import { MAX_BYTES } from "@/lib/csv/students";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

async function run(fn: () => Promise<ActionState | void>, path?: string): Promise<ActionState> {
  try {
    const res = (await fn()) ?? { ok: true, message: "common.saved" };
    if (path) revalidatePath(path);
    return res;
  } catch (e) {
    if ((e as Error).message?.startsWith("csv.")) return { message: (e as Error).message };
    return { message: dbErrorKey(e) };
  }
}

// Setup step 1: profile ------------------------------------------------------
export async function saveProfile(_: ActionState, fd: FormData): Promise<ActionState> {
  const name = str(fd, "name");
  const type = str(fd, "type");
  if (name.length < 2 || name.length > 120) return { fieldErrors: { name: "errors.name_length" } };
  if (type !== "school" && type !== "coaching") return { fieldErrors: { type: "errors.required" } };
  return run(
    () =>
      inArea("admin", async (tx, { org }) => {
        await tx.query("update public.organizations set name = $1, type = $2 where id = $3", [name, type, org.org_id]);
      }),
    "/admin",
  );
}

// Setup step 2: branding -------------------------------------------------------
const LOGO_MAX = 300_000;

function sniffImage(b: Buffer): string | null {
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 12 && b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP")
    return "image/webp";
  return null;
}

export async function saveBranding(_: ActionState, fd: FormData): Promise<ActionState> {
  const color = str(fd, "color").toUpperCase();
  if (!isHexColor(color)) return { fieldErrors: { color: "errors.color_invalid" } };
  const file = fd.get("logo");
  let logo: Buffer | null = null;
  let mime: string | null = null;
  if (file instanceof File && file.size > 0) {
    if (file.size > LOGO_MAX) return { fieldErrors: { logo: "errors.logo_too_big" } };
    logo = Buffer.from(await file.arrayBuffer());
    // Trust the file's bytes, not its name or the browser's claim.
    mime = sniffImage(logo);
    if (!mime) return { fieldErrors: { logo: "errors.logo_type" } };
  }
  const removeLogo = fd.get("removeLogo") === "on";
  return run(
    () =>
      inArea("admin", async (tx, { org }) => {
        await tx.query("update public.organizations set primary_color = $1 where id = $2", [color, org.org_id]);
        if (logo) {
          await tx.query("update public.organizations set logo = $1, logo_mime = $2 where id = $3", [logo, mime, org.org_id]);
        } else if (removeLogo) {
          await tx.query("update public.organizations set logo = null, logo_mime = null where id = $1", [org.org_id]);
        }
      }),
    "/admin",
  );
}

// Setup step 3: academic year ----------------------------------------------------
export async function saveYear(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({ startsOn: z.iso.date(), endsOn: z.iso.date() })
    .safeParse({ startsOn: str(fd, "startsOn"), endsOn: str(fd, "endsOn") });
  if (!parsed.success || parsed.data.endsOn <= parsed.data.startsOn) return { fieldErrors: { endsOn: "errors.dates_invalid" } };
  const { startsOn, endsOn } = parsed.data;
  const label = `${startsOn.slice(0, 4)}-${endsOn.slice(2, 4)}`;
  return run(
    () =>
      inArea("admin", async (tx, { org }) => {
        const yearId = await currentYearId(tx, org.org_id);
        if (yearId) {
          await tx.query("update public.academic_years set label = $1, starts_on = $2, ends_on = $3 where id = $4", [
            label,
            startsOn,
            endsOn,
            yearId,
          ]);
        } else {
          await tx.query(
            "insert into public.academic_years (org_id, label, starts_on, ends_on, is_current) values ($1, $2, $3, $4, true)",
            [org.org_id, label, startsOn, endsOn],
          );
        }
      }),
    "/admin",
  );
}

// Setup step 4: classes and sections / batches -----------------------------------
export async function addGroups(_: ActionState, fd: FormData): Promise<ActionState> {
  return run(
    () =>
      inArea("admin", async (tx, { org }): Promise<ActionState> => {
        const yearId = await currentYearId(tx, org.org_id);
        if (!yearId) return { message: "errors.no_year" };
        const names: { name: string; level: number | null }[] = [];
        if (org.org_type === "school") {
          const levels = fd.getAll("levels").map(Number).filter((n) => n >= 1 && n <= 12);
          const sections = str(fd, "sections")
            .toUpperCase()
            .split(/[\s,]+/)
            .filter((s) => /^[A-Z]$/.test(s));
          if (!levels.length) return { fieldErrors: { levels: "errors.pick_class" } };
          if (!sections.length) return { fieldErrors: { sections: "errors.sections_invalid" } };
          for (const l of levels) for (const s of sections) names.push({ name: `${l} ${s}`, level: l });
        } else {
          const name = str(fd, "name");
          if (!name || name.length > 60) return { fieldErrors: { name: "errors.name_length" } };
          const level = Number(str(fd, "level")) || null;
          names.push({ name, level: level && level >= 1 && level <= 12 ? level : null });
        }
        const existing = new Set(
          (
            await tx.query<{ name: string }>("select lower(name) as name from public.groups where org_id = $1 and academic_year_id = $2", [
              org.org_id,
              yearId,
            ])
          ).map((r) => r.name),
        );
        let added = 0;
        for (const n of names) {
          if (existing.has(n.name.toLowerCase())) continue;
          await tx.query(
            "insert into public.groups (org_id, academic_year_id, kind, name, class_level) values ($1, $2, $3, $4, $5)",
            [org.org_id, yearId, org.org_type === "school" ? "section" : "batch", n.name, n.level],
          );
          added++;
        }
        return { ok: true, message: added ? "groups.added" : "groups.nothingNew" };
      }),
    "/admin",
  );
}

export async function deleteGroup(fd: FormData): Promise<void> {
  const id = str(fd, "groupId");
  await inArea("admin", async (tx, { org }) => {
    // Only empty groups can be deleted, so no student is left without a class by accident.
    await tx.query(
      "delete from public.groups g where g.id = $1 and g.org_id = $2 and not exists (select 1 from public.enrollments e where e.group_id = g.id)",
      [id, org.org_id],
    );
  });
  revalidatePath("/admin");
}

export async function setClassTeacher(fd: FormData): Promise<void> {
  const groupId = str(fd, "groupId");
  const teacher = str(fd, "teacherId") || null;
  await inArea("admin", (tx, { org }) =>
    tx.query("update public.groups set class_teacher_id = $1 where id = $2 and org_id = $3", [teacher, groupId, org.org_id]),
  );
  revalidatePath("/admin");
}

// Setup step 5: subjects --------------------------------------------------------
export async function addSubject(_: ActionState, fd: FormData): Promise<ActionState> {
  const name = str(fd, "name");
  if (!name || name.length > 60) return { fieldErrors: { name: "errors.name_length" } };
  return run(
    () =>
      inArea("admin", async (tx, { org }) => {
        await tx.query("insert into public.subjects (org_id, name) values ($1, $2)", [org.org_id, name]);
      }),
    "/admin",
  );
}

export async function deleteSubject(fd: FormData): Promise<void> {
  const id = str(fd, "subjectId");
  await inArea("admin", (tx, { org }) =>
    tx.query(
      "delete from public.subjects s where s.id = $1 and s.org_id = $2 and not exists (select 1 from public.teacher_assignments ta where ta.subject_id = s.id)",
      [id, org.org_id],
    ),
  );
  revalidatePath("/admin");
}

export async function finishSetup(): Promise<void> {
  await inArea("admin", (tx, { org }) =>
    tx.query("update public.organizations set setup_completed_at = coalesce(setup_completed_at, now()) where id = $1", [org.org_id]),
  );
  revalidatePath("/admin");
  redirect("/admin");
}

// Teachers ----------------------------------------------------------------------
const emailRe = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Invite one or many teachers: one email per line (or separated by commas). */
export async function inviteTeachers(_: ActionState, fd: FormData): Promise<ActionState> {
  const emails = [...new Set(str(fd, "emails").toLowerCase().split(/[\s,;]+/).filter(Boolean))];
  if (!emails.length) return { fieldErrors: { emails: "errors.required" } };
  if (emails.length > 200) return { fieldErrors: { emails: "errors.too_many" } };
  const bad = emails.filter((e) => !emailRe.test(e) || e.length > 200);
  if (bad.length) return { fieldErrors: { emails: "errors.email_invalid" } };
  return run(
    () =>
      inArea("admin", async (tx, { org, viewer }) => {
        let added = 0;
        for (const email of emails) {
          const rows = await tx.query(
            `insert into public.invitations (org_id, email, role, invited_by) values ($1, $2, 'teacher', $3)
             on conflict (org_id, email, role) where status = 'pending' do nothing returning id`,
            [org.org_id, email, viewer.userId],
          );
          added += rows.length;
        }
        return { ok: true, message: "teachers.invitesSent", data: { added } };
      }),
    "/admin/teachers",
  );
}

export async function revokeInvite(fd: FormData): Promise<void> {
  await inArea("admin", (tx, { org }) =>
    tx.query("update public.invitations set status = 'revoked' where id = $1 and org_id = $2 and status = 'pending'", [
      str(fd, "inviteId"),
      org.org_id,
    ]),
  );
  revalidatePath("/admin/teachers");
}

/** A teacher who leaves: switch their login off for this organisation (PRD 9 edge case). */
export async function setTeacherStatus(fd: FormData): Promise<void> {
  const status = str(fd, "status") === "active" ? "active" : "disabled";
  await inArea("admin", (tx, { org }) =>
    tx.query("update public.memberships set status = $1 where org_id = $2 and user_id = $3 and role = 'teacher'", [
      status,
      org.org_id,
      str(fd, "userId"),
    ]),
  );
  revalidatePath("/admin/teachers");
}

export async function addAssignment(_: ActionState, fd: FormData): Promise<ActionState> {
  const teacherId = str(fd, "teacherId");
  const groupId = str(fd, "groupId");
  const subjectId = str(fd, "subjectId");
  if (!teacherId || !groupId || !subjectId) return { message: "errors.pick_all" };
  return run(
    () =>
      inArea("admin", async (tx, { org }) => {
        await tx.query(
          "insert into public.teacher_assignments (org_id, teacher_id, group_id, subject_id) values ($1, $2, $3, $4)",
          [org.org_id, teacherId, groupId, subjectId],
        );
      }),
    "/admin/teachers",
  );
}

export async function removeAssignment(fd: FormData): Promise<void> {
  await inArea("admin", (tx, { org }) =>
    tx.query("delete from public.teacher_assignments where id = $1 and org_id = $2", [str(fd, "assignmentId"), org.org_id]),
  );
  revalidatePath("/admin/teachers");
}

// Students ----------------------------------------------------------------------
export async function addStudent(_: ActionState, fd: FormData): Promise<ActionState> {
  const admissionNo = str(fd, "admissionNo");
  const name = str(fd, "name").replace(/\s+/g, " ");
  const groupId = str(fd, "groupId");
  const rollNo = str(fd, "rollNo") || null;
  const fieldErrors: Record<string, string> = {};
  if (!admissionNo || admissionNo.length > 30 || !/^[A-Za-z0-9/_.\- ]+$/.test(admissionNo)) fieldErrors.admissionNo = "errors.admission_invalid";
  if (!name || name.length > 120) fieldErrors.name = "errors.name_length";
  if (!groupId) fieldErrors.groupId = "errors.required";
  if (rollNo && rollNo.length > 10) fieldErrors.rollNo = "errors.roll_invalid";
  if (Object.keys(fieldErrors).length) return { fieldErrors };
  return run(
    () =>
      inArea("admin", async (tx, { org }) => {
        const yearId = await currentYearId(tx, org.org_id);
        const [s] = await tx.query<{ id: string }>(
          "insert into public.students (org_id, admission_no, full_name, roll_no) values ($1, $2, $3, $4) returning id",
          [org.org_id, admissionNo, name, rollNo],
        );
        await tx.query(
          "insert into public.enrollments (org_id, student_id, group_id, academic_year_id) values ($1, $2, $3, $4)",
          [org.org_id, s.id, groupId, yearId],
        );
        return { ok: true, message: "students.added" };
      }),
    "/admin/students",
  );
}

export async function setStudentStatus(fd: FormData): Promise<void> {
  const status = str(fd, "status") === "active" ? "active" : "left";
  await inArea("admin", (tx, { org }) =>
    tx.query("update public.students set status = $1 where id = $2 and org_id = $3", [status, str(fd, "studentId"), org.org_id]),
  );
  revalidatePath("/admin/students");
}

// Student CSV import ---------------------------------------------------------
async function readCsv(fd: FormData): Promise<string | null> {
  const file = fd.get("file");
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_BYTES) return null;
    return await file.text();
  }
  const text = String(fd.get("csv") ?? "");
  return text.length > 0 && text.length <= MAX_BYTES ? text : null;
}

export async function previewImport(_: ActionState, fd: FormData): Promise<ActionState> {
  const csv = await readCsv(fd);
  if (!csv) return { message: "csv.choose_file" };
  const createMissingGroups = fd.get("createMissingGroups") === "on";
  return run(() =>
    inArea("admin", async (tx, { org }) => {
      const yearId = await currentYearId(tx, org.org_id);
      if (!yearId) return { message: "errors.no_year" };
      const report = await previewStudentImport(tx, org.org_id, yearId, csv, { createMissingGroups });
      if (report.fatal) return { message: report.fatal };
      return { ok: true, data: { report, csv, createMissingGroups } };
    }),
  );
}

export async function commitImport(_: ActionState, fd: FormData): Promise<ActionState> {
  const csv = await readCsv(fd);
  if (!csv) return { message: "csv.choose_file" };
  const createMissingGroups = fd.get("createMissingGroups") === "on";
  const skipProblemRows = fd.get("skipProblemRows") === "on";
  return run(
    () =>
      inArea("admin", async (tx, { org }) => {
        const yearId = await currentYearId(tx, org.org_id);
        if (!yearId) return { message: "errors.no_year" };
        const res = await commitStudentImport(tx, org.org_id, yearId, org.org_type, csv, { createMissingGroups, skipProblemRows });
        return {
          ok: true,
          message: "csv.done",
          data: { done: { imported: res.imported, skipped: res.report.alreadyInSystem.length, problems: res.report.problems.length, groupsCreated: res.groupsCreated } },
        };
      }),
    "/admin/students",
  );
}
