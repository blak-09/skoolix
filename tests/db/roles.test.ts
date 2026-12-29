import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "@/server/db/types";
import { ID, as, errorOf, freshDb } from "../helpers/db";

let db: Db;
beforeAll(async () => {
  db = await freshDb();
});
afterAll(() => db.close());

const studentIds = (user: string) =>
  as(db, user, (tx) => tx.query<{ id: string }>("select id from public.students order by admission_no")).then((r) =>
    r.map((x) => x.id).sort(),
  );

describe("parents see only their own approved child", () => {
  it("approved mother sees Aarav, and nobody else", async () => {
    expect(await studentIds(ID.ashaA)).toEqual([ID.aarav]);
  });

  it("approved mother sees only Aarav's section, not other sections", async () => {
    const groups = await as(db, ID.ashaA, (tx) => tx.query<{ id: string }>("select id from public.groups"));
    expect(groups.map((g) => g.id)).toEqual([ID.group8B]);
  });

  it("a pending father sees nothing about the child", async () => {
    expect(await studentIds(ID.vikramA)).toEqual([]);
    for (const t of ["enrollments", "groups", "teacher_assignments"]) {
      const rows = await as(db, ID.vikramA, (tx) => tx.query(`select 1 from public.${t}`));
      expect(rows, t).toEqual([]);
    }
    const others = await as(db, ID.vikramA, (tx) =>
      tx.query("select 1 from public.memberships where user_id <> $1::uuid", [ID.vikramA]),
    );
    expect(others).toEqual([]);
  });

  it("a pending father can see his own request and its status", async () => {
    const rows = await as(db, ID.vikramA, (tx) => tx.query<{ status: string }>("select status from public.parent_links"));
    expect(rows).toEqual([{ status: "pending" }]);
  });

  it("a rejected link sees nothing", async () => {
    await as(db, ID.meenaA, (tx) =>
      tx.query(
        "select public.decide_parent_link(id, 'rejected', 'Admission number does not match') from public.parent_links where parent_id = $1",
        [ID.vikramA],
      ),
    );
    expect(await studentIds(ID.vikramA)).toEqual([]);
    const [link] = await as(db, ID.vikramA, (tx) =>
      tx.query<{ status: string; decision_reason: string }>("select status, decision_reason from public.parent_links"),
    );
    expect(link).toEqual({ status: "rejected", decision_reason: "Admission number does not match" });
  });

  it("a revoked link loses access immediately", async () => {
    await as(db, ID.adminA, (tx) =>
      tx.query("select public.decide_parent_link(id, 'revoked', 'Left the family') from public.parent_links where parent_id = $1", [
        ID.ashaA,
      ]),
    );
    expect(await studentIds(ID.ashaA)).toEqual([]);
    // put it back for the other tests
    await db.asSystem((tx) => tx.query("update public.parent_links set status = 'approved' where parent_id = $1", [ID.ashaA]));
  });

  it("a parent cannot change a link or approve themselves", async () => {
    expect(
      await errorOf(as(db, ID.vikramA, (tx) => tx.query("update public.parent_links set status = 'approved'"))),
    ).toMatch(/permission denied/);
    expect(
      await errorOf(
        as(db, ID.vikramA, (tx) =>
          tx.query("select public.decide_parent_link(id, 'approved', null) from public.parent_links where parent_id = $1", [
            ID.vikramA,
          ]),
        ),
      ),
    ).toMatch(/not_allowed/);
  });

  it("a parent cannot add or edit students", async () => {
    expect(
      await errorOf(
        as(db, ID.ashaA, (tx) =>
          tx.query("insert into public.students (org_id, admission_no, full_name) values ($1, 'X-1', 'X')", [ID.orgA]),
        ),
      ),
    ).toMatch(/row-level security|permission denied/);
    const rows = await as(db, ID.ashaA, (tx) =>
      tx.query("update public.students set full_name = 'Changed' where id = $1 returning 1", [ID.aarav]),
    );
    expect(rows).toEqual([]);
  });

  it("a parent cannot make themselves platform admin", async () => {
    expect(
      await errorOf(as(db, ID.ashaA, (tx) => tx.query("update public.profiles set is_platform_admin = true where id = $1", [ID.ashaA]))),
    ).toMatch(/permission denied/);
  });
});

describe("teachers see only their assigned groups", () => {
  it("class teacher of 8 B sees 8 B students only", async () => {
    expect(await studentIds(ID.meenaA)).toEqual([ID.aarav, ID.diya].sort());
  });

  it("science teacher of 7 A sees 7 A students only", async () => {
    expect(await studentIds(ID.raviA)).toEqual([ID.kabir]);
  });

  it("a teacher sees only own assignments, not colleagues'", async () => {
    const rows = await as(db, ID.raviA, (tx) => tx.query<{ teacher_id: string }>("select teacher_id from public.teacher_assignments"));
    expect(new Set(rows.map((r) => r.teacher_id))).toEqual(new Set([ID.raviA]));
  });

  it("only the class teacher (or admin) sees and decides parent links of a section", async () => {
    const meena = await as(db, ID.meenaA, (tx) => tx.query("select id from public.parent_links"));
    const ravi = await as(db, ID.raviA, (tx) => tx.query("select id from public.parent_links"));
    expect(meena.length).toBeGreaterThan(0);
    expect(ravi).toEqual([]);
  });

  it("a subject teacher who is not class teacher cannot approve", async () => {
    // Ravi teaches 7 A science but is not 8 B's class teacher.
    const [link] = await db.asSystem((tx) => tx.query<{ id: string }>("select id from public.parent_links where student_id = $1 limit 1", [ID.aarav]));
    expect(await errorOf(as(db, ID.raviA, (tx) => tx.query("select public.decide_parent_link($1, 'approved', null)", [link.id])))).toMatch(
      /not_allowed/,
    );
  });

  it("a teacher cannot add students or change groups", async () => {
    expect(
      await errorOf(
        as(db, ID.meenaA, (tx) =>
          tx.query("insert into public.students (org_id, admission_no, full_name) values ($1, 'T-1', 'T')", [ID.orgA]),
        ),
      ),
    ).toMatch(/row-level security/);
    const rows = await as(db, ID.meenaA, (tx) => tx.query("update public.groups set name = 'x' returning 1"));
    expect(rows).toEqual([]);
  });

  it("a disabled teacher loses access", async () => {
    await as(db, ID.adminA, (tx) =>
      tx.query("update public.memberships set status = 'disabled' where user_id = $1 and org_id = $2", [ID.raviA, ID.orgA]),
    );
    expect(await studentIds(ID.raviA)).toEqual([]);
    await as(db, ID.adminA, (tx) =>
      tx.query("update public.memberships set status = 'active' where user_id = $1 and org_id = $2", [ID.raviA, ID.orgA]),
    );
  });
});

describe("admins", () => {
  it("see every student of their own organisation", async () => {
    expect(await studentIds(ID.adminA)).toEqual([ID.aarav, ID.diya, ID.kabir].sort());
  });

  it("cannot remove the last admin", async () => {
    expect(
      await errorOf(as(db, ID.adminA, (tx) => tx.query("update public.memberships set role = 'teacher' where user_id = $1", [ID.adminA]))),
    ).toMatch(/permission denied/);
    await expect(db.asSystem(tx=>tx.query("update public.memberships set role='teacher' where user_id=$1",[ID.adminA]))).rejects.toThrow(/last_admin/);
  });

  it("cannot make a non-staff person a class teacher", async () => {
    expect(
      await errorOf(
        as(db, ID.adminA, (tx) => tx.query("update public.groups set class_teacher_id = $1 where id = $2", [ID.ashaA, ID.group7A])),
      ),
    ).toMatch(/not_staff_of_org/);
  });

  it("cannot change the join code directly", async () => {
    expect(
      await errorOf(as(db, ID.adminA, (tx) => tx.query("update public.organizations set join_code = 'HACKED' where id = $1", [ID.orgA]))),
    ).toMatch(/permission denied/);
  });
});
