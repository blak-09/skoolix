import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db, Tx } from "@/server/db/types";
import { commitStudentImport, previewStudentImport } from "@/server/data/import-students";
import { ID, as, errorOf, freshDb } from "../helpers/db";

let db: Db;
beforeAll(async () => {
  db = await freshDb();
});
afterAll(() => db.close());

const count = async (sql: string) =>
  (await db.asSystem((tx) => tx.query<{ n: number }>(`select count(*)::int as n from ${sql}`, [])))[0].n;

const CSV = ["admission_no,student_name,class,roll_no", "N-1,Ishaan Rao,8 B,10", "N-2,Meera Das,9 A,11", "N-3,Tara Sen,9 A,12"].join("\n");

describe("student CSV import against the database", () => {
  it("preview saves nothing", async () => {
    const before = await count("public.students");
    const r = await as(db, ID.adminA, (tx) => previewStudentImport(tx, ID.orgA, ID.yearA, CSV, { createMissingGroups: false }));
    expect(r.ready).toHaveLength(1);
    expect(r.problems).toHaveLength(2); // 9 A does not exist yet
    expect(await count("public.students")).toBe(before);
  });

  it("refuses to import when there are bad rows and the admin has not chosen to skip them", async () => {
    const before = await count("public.students");
    const err = await errorOf(
      as(db, ID.adminA, (tx) =>
        commitStudentImport(tx, ID.orgA, ID.yearA, "school", CSV, { createMissingGroups: false, skipProblemRows: false }),
      ),
    );
    expect(err).toBe("csv.has_problems");
    expect(await count("public.students")).toBe(before);
  });

  it("if anything fails halfway, nothing is saved (never a half import)", async () => {
    const before = await count("public.students");
    const groupsBefore = await count("public.groups");
    const err = await errorOf(
      as(db, ID.adminA, (tx) => {
        let inserts = 0;
        const failing: Tx = {
          query: (sql, params) => {
            if (sql.includes("insert into public.students") && ++inserts === 3) throw new Error("simulated failure");
            return tx.query(sql, params);
          },
        };
        return commitStudentImport(failing, ID.orgA, ID.yearA, "school", CSV, { createMissingGroups: true, skipProblemRows: false });
      }),
    );
    expect(err).toBe("simulated failure");
    expect(await count("public.students")).toBe(before);
    expect(await count("public.groups")).toBe(groupsBefore); // the new class 9 A was rolled back too
  });

  it("imports good rows, creates missing classes when asked, and enrolls students", async () => {
    const res = await as(db, ID.adminA, (tx) =>
      commitStudentImport(tx, ID.orgA, ID.yearA, "school", CSV, { createMissingGroups: true, skipProblemRows: false }),
    );
    expect(res.imported).toBe(3);
    expect(res.groupsCreated).toBe(1);
    const rows = await as(db, ID.adminA, (tx) =>
      tx.query<{ admission_no: string; group: string }>(
        `select s.admission_no, g.name as group from public.students s
         join public.enrollments e on e.student_id = s.id join public.groups g on g.id = e.group_id
         where s.admission_no like 'N-%' order by 1`,
      ),
    );
    expect(rows).toEqual([
      { admission_no: "N-1", group: "8 B" },
      { admission_no: "N-2", group: "9 A" },
      { admission_no: "N-3", group: "9 A" },
    ]);
  });

  it("importing the same file again creates no duplicates", async () => {
    const before = await count("public.students");
    const res = await as(db, ID.adminA, (tx) =>
      commitStudentImport(tx, ID.orgA, ID.yearA, "school", CSV, { createMissingGroups: true, skipProblemRows: false }),
    );
    expect(res.imported).toBe(0);
    expect(res.report.alreadyInSystem).toHaveLength(3);
    expect(await count("public.students")).toBe(before);
  });

  it("a teacher cannot import students", async () => {
    const err = await errorOf(
      as(db, ID.meenaA, (tx) =>
        commitStudentImport(tx, ID.orgA, ID.yearA, "school", "admission_no,student_name,class\nZ-1,Zed,8 B", {
          createMissingGroups: false,
          skipProblemRows: false,
        }),
      ),
    );
    expect(err).toMatch(/row-level security/);
  });

  it("an admin of B cannot import into A, even by passing A's id", async () => {
    const err = await errorOf(
      as(db, ID.adminB, (tx) =>
        commitStudentImport(tx, ID.orgA, ID.yearA, "school", "admission_no,student_name,class\nZ-2,Zed,8 B", {
          createMissingGroups: true,
          skipProblemRows: false,
        }),
      ),
    );
    expect(err).toMatch(/row-level security/);
  });
});
