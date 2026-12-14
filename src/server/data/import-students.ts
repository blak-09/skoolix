import type { Tx } from "@/server/db/types";
import { checkStudentRows, classLevelOf, parseStudentCsv, type ImportReport } from "@/server/csv/students";

export type ImportOptions = { createMissingGroups: boolean };

/** Build the preview report from the CSV and the organisation's current data. */
export async function previewStudentImport(
  tx: Tx,
  orgId: string,
  yearId: string,
  csv: string,
  opts: ImportOptions,
): Promise<ImportReport> {
  const { rows, fatal } = parseStudentCsv(csv);
  if (fatal) return { fatal, totalRows: 0, ready: [], problems: [], alreadyInSystem: [], missingGroups: [] };
  const existing = await tx.query<{ admission_no: string }>("select admission_no from public.students where org_id = $1", [orgId]);
  const groups = await tx.query<{ name: string }>(
    "select name from public.groups where org_id = $1 and academic_year_id = $2",
    [orgId, yearId],
  );
  return {
    fatal: null,
    ...checkStudentRows(rows, {
      existingAdmissionNos: new Set(existing.map((e) => e.admission_no)),
      existingGroups: new Set(groups.map((g) => g.name)),
      createMissingGroups: opts.createMissingGroups,
    }),
  };
}

/**
 * Save the import inside the caller's single transaction: if any statement
 * fails, nothing at all is saved (never a half import). The report is rebuilt
 * from the CSV here, so a stale or edited preview cannot be trusted by mistake.
 */
export async function commitStudentImport(
  tx: Tx,
  orgId: string,
  yearId: string,
  orgType: "school" | "coaching",
  csv: string,
  opts: ImportOptions & { skipProblemRows: boolean },
): Promise<{ report: ImportReport; imported: number; groupsCreated: number }> {
  const report = await previewStudentImport(tx, orgId, yearId, csv, opts);
  if (report.fatal) throw new Error(report.fatal);
  if (report.problems.length > 0 && !opts.skipProblemRows) throw new Error("csv.has_problems");

  let groupsCreated = 0;
  if (opts.createMissingGroups) {
    for (const name of report.missingGroups) {
      if (!report.ready.some((r) => r.groupName.toLowerCase() === name.toLowerCase())) continue;
      await tx.query(
        "insert into public.groups (org_id, academic_year_id, kind, name, class_level) values ($1, $2, $3, $4, $5)",
        [orgId, yearId, orgType === "school" ? "section" : "batch", name, classLevelOf(name)],
      );
      groupsCreated++;
    }
  }

  const groups = await tx.query<{ id: string; name: string }>(
    "select id, name from public.groups where org_id = $1 and academic_year_id = $2",
    [orgId, yearId],
  );
  const groupId = new Map(groups.map((g) => [g.name.toLowerCase(), g.id]));

  for (const r of report.ready) {
    const gid = groupId.get(r.groupName.toLowerCase());
    if (!gid) throw new Error("csv.class_not_found");
    const [s] = await tx.query<{ id: string }>(
      "insert into public.students (org_id, admission_no, full_name, roll_no) values ($1, $2, $3, $4) returning id",
      [orgId, r.admissionNo, r.name, r.rollNo],
    );
    await tx.query(
      "insert into public.enrollments (org_id, student_id, group_id, academic_year_id) values ($1, $2, $3, $4)",
      [orgId, s.id, gid, yearId],
    );
  }
  return { report, imported: report.ready.length, groupsCreated };
}
