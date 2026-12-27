import { describe, expect, it } from "vitest";
import { checkStudentRows, normaliseGroupName, parseStudentCsv } from "@/server/csv/students";

const ctx = (over: Partial<Parameters<typeof checkStudentRows>[1]> = {}) => ({
  existingAdmissionNos: new Set<string>(),
  existingGroups: new Set(["8 B", "7 A"]),
  createMissingGroups: false,
  ...over,
});

describe("parsing", () => {
  it("rejects malformed rows before preview or import", () => {
    expect(parseStudentCsv("admission_no,student_name,class\nS-1,A,8 B,extra").fatal).toBe("csv.invalid_format");
  });
  it("accepts forgiving headers, any order, and Excel's byte-order mark", () => {
    const { rows, fatal } = parseStudentCsv("﻿Name,Admission Number,Section,Roll\nAarav Gupta,S-1,8-b,4\n");
    expect(fatal).toBeNull();
    expect(rows).toEqual([{ line: 2, admissionNo: "S-1", name: "Aarav Gupta", groupName: "8 B", rollNo: "4" }]);
  });

  it("stops when a required column is missing", () => {
    expect(parseStudentCsv("name,class\nA,8 B").fatal).toBe("csv.missing_columns");
  });

  it("stops on an empty file", () => {
    expect(parseStudentCsv("admission_no,student_name,class\n").fatal).toBe("csv.empty");
  });

  it("normalises class names but keeps batch names", () => {
    expect(normaliseGroupName(" 8  b ")).toBe("8 B");
    expect(normaliseGroupName("Class 10-A")).toBe("10 A");
    expect(normaliseGroupName("JEE Morning")).toBe("JEE Morning");
  });
});

describe("checking rows", () => {
  it("reports every bad row with all its reasons, and keeps good rows", () => {
    const { rows } = parseStudentCsv(
      ["admission_no,student_name,class,roll_no", "S-1,Aarav,8 B,1", ",No Number,8 B,", "S-3,,8 B,", "S-4,Bad Roll,8 B,12345678901"].join("\n"),
    );
    const r = checkStudentRows(rows, ctx());
    expect(r.ready.map((x) => x.admissionNo)).toEqual(["S-1"]);
    expect(r.problems).toEqual([
      { line: 3, admissionNo: "", reasons: ["csv.admission_missing"] },
      { line: 4, admissionNo: "S-3", reasons: ["csv.name_missing"] },
      { line: 5, admissionNo: "S-4", reasons: ["csv.roll_invalid"] },
    ]);
  });

  it("flags both rows when an admission number appears twice in the file", () => {
    const { rows } = parseStudentCsv("admission_no,student_name,class\nS-1,A,8 B\ns-1,B,8 B\nS-2,C,8 B");
    const r = checkStudentRows(rows, ctx());
    expect(r.problems.map((p) => [p.line, p.reasons])).toEqual([
      [2, ["csv.duplicate_in_file"]],
      [3, ["csv.duplicate_in_file"]],
    ]);
    expect(r.ready.map((x) => x.admissionNo)).toEqual(["S-2"]);
  });

  it("skips admission numbers already in the system instead of duplicating them", () => {
    const { rows } = parseStudentCsv("admission_no,student_name,class\nS-1001,Aarav,8 B\nS-9,New,8 B");
    const r = checkStudentRows(rows, ctx({ existingAdmissionNos: new Set(["S-1001"]) }));
    expect(r.alreadyInSystem).toEqual([{ line: 2, admissionNo: "S-1001" }]);
    expect(r.ready.map((x) => x.admissionNo)).toEqual(["S-9"]);
  });

  it("reports missing classes as errors, unless the admin chose to create them", () => {
    const { rows } = parseStudentCsv("admission_no,student_name,class\nS-1,A,9 C\nS-2,B,8 B");
    const strict = checkStudentRows(rows, ctx());
    expect(strict.problems).toEqual([{ line: 2, admissionNo: "S-1", reasons: ["csv.class_not_found"] }]);
    expect(strict.missingGroups).toEqual(["9 C"]);
    const create = checkStudentRows(rows, ctx({ createMissingGroups: true }));
    expect(create.problems).toEqual([]);
    expect(create.ready).toHaveLength(2);
  });
});
