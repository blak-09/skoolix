import Papa from "papaparse";

/**
 * Student CSV import: parse and check every row before anything is saved.
 * Pure functions, so they are tested without a database.
 *
 * Columns (any order, header names are forgiving):
 *   admission_no, student_name, class, roll_no (optional)
 */

export const MAX_ROWS = 5000;
export const MAX_BYTES = 1_000_000;

export type CsvRow = { line: number; admissionNo: string; name: string; groupName: string; rollNo: string | null };

export type RowProblem = { line: number; admissionNo: string; reasons: string[] };

export type ImportReport = {
  fatal: string | null;
  totalRows: number;
  ready: CsvRow[];
  problems: RowProblem[];
  alreadyInSystem: { line: number; admissionNo: string }[];
  missingGroups: string[];
};

const HEADER_ALIASES: Record<keyof Omit<CsvRow, "line">, string[]> = {
  admissionNo: ["admission_no", "admission no", "admission number", "admission_number", "adm no", "adm_no", "admission"],
  name: ["student_name", "student name", "name", "full name", "full_name"],
  groupName: ["class", "section", "class_section", "class section", "batch", "group"],
  rollNo: ["roll_no", "roll no", "roll", "roll number", "roll_number"],
};

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/** "8-b", "8B", " 8  b " all become "8 B". Batch names are kept as written. */
export function normaliseGroupName(raw: string): string {
  const s = raw.trim().replace(/\s+/g, " ");
  const m = s.match(/^(?:class\s*)?(\d{1,2})\s*[-\s/]?\s*([A-Za-z])$/i);
  return m ? `${Number(m[1])} ${m[2].toUpperCase()}` : s;
}

export function classLevelOf(groupName: string): number | null {
  const m = groupName.match(/^(\d{1,2}) [A-Z]$/);
  const n = m ? Number(m[1]) : NaN;
  return n >= 1 && n <= 12 ? n : null;
}

export function parseStudentCsv(text: string): { rows: CsvRow[]; fatal: string | null } {
  if (text.length > MAX_BYTES) return { rows: [], fatal: "csv.too_big" };
  const clean = text.replace(/^﻿/, ""); // Excel adds a byte-order mark
  const parsed = Papa.parse<Record<string, string>>(clean, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => norm(h),
  });
  const headers = parsed.meta.fields ?? [];
  if (parsed.errors.length || Object.keys(parsed.meta.renamedHeaders ?? {}).length)
    return { rows: [], fatal: "csv.invalid_format" };
  const pick = (key: keyof typeof HEADER_ALIASES) => headers.find((h) => HEADER_ALIASES[key].includes(h));
  const col = { admissionNo: pick("admissionNo"), name: pick("name"), groupName: pick("groupName"), rollNo: pick("rollNo") };
  if (!col.admissionNo || !col.name || !col.groupName) return { rows: [], fatal: "csv.missing_columns" };
  if (parsed.data.length === 0) return { rows: [], fatal: "csv.empty" };
  if (parsed.data.length > MAX_ROWS) return { rows: [], fatal: "csv.too_many_rows" };

  const rows = parsed.data.map((r, i) => ({
    line: i + 2, // line 1 is the header
    admissionNo: (r[col.admissionNo!] ?? "").trim(),
    name: (r[col.name!] ?? "").trim().replace(/\s+/g, " "),
    groupName: normaliseGroupName(r[col.groupName!] ?? ""),
    rollNo: col.rollNo ? (r[col.rollNo] ?? "").trim() || null : null,
  }));
  return { rows, fatal: null };
}

/**
 * Check every row. Nothing is saved here.
 * - Bad rows are listed with every reason.
 * - Admission numbers already in the system are skipped, never duplicated (PRD FR-04).
 * - The same admission number twice in the file: both rows are errors.
 * - A class that does not exist is an error, unless the admin chose to create it.
 */
export function checkStudentRows(
  rows: CsvRow[],
  ctx: { existingAdmissionNos: Set<string>; existingGroups: Set<string>; createMissingGroups: boolean },
): Omit<ImportReport, "fatal"> {
  const counts = new Map<string, number>();
  for (const r of rows) {
    const k = r.admissionNo.toUpperCase();
    if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const existingUpper = new Set([...ctx.existingAdmissionNos].map((a) => a.toUpperCase()));
  const groupsLower = new Set([...ctx.existingGroups].map((g) => g.toLowerCase()));

  const ready: CsvRow[] = [];
  const problems: RowProblem[] = [];
  const alreadyInSystem: { line: number; admissionNo: string }[] = [];
  const missing = new Set<string>();

  for (const r of rows) {
    const reasons: string[] = [];
    if (!r.admissionNo) reasons.push("csv.admission_missing");
    else if (r.admissionNo.length > 30 || !/^[A-Za-z0-9/_.\- ]+$/.test(r.admissionNo)) reasons.push("csv.admission_invalid");
    if (!r.name) reasons.push("csv.name_missing");
    else if (r.name.length > 120) reasons.push("csv.name_too_long");
    if (!r.groupName) reasons.push("csv.class_missing");
    else if (r.groupName.length > 60) reasons.push("csv.class_invalid");
    if (r.rollNo && r.rollNo.length > 10) reasons.push("csv.roll_invalid");
    if (r.admissionNo && (counts.get(r.admissionNo.toUpperCase()) ?? 0) > 1) reasons.push("csv.duplicate_in_file");

    const groupExists = r.groupName && groupsLower.has(r.groupName.toLowerCase());
    if (r.groupName && !groupExists) {
      missing.add(r.groupName);
      if (!ctx.createMissingGroups) reasons.push("csv.class_not_found");
    }

    if (reasons.length) problems.push({ line: r.line, admissionNo: r.admissionNo, reasons });
    else if (existingUpper.has(r.admissionNo.toUpperCase())) alreadyInSystem.push({ line: r.line, admissionNo: r.admissionNo });
    else ready.push(r);
  }

  return {
    totalRows: rows.length,
    ready,
    problems,
    alreadyInSystem,
    missingGroups: [...missing].sort((a, b) => a.localeCompare(b, "en", { numeric: true })),
  };
}
