import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "@/server/db/types";
import { ID, as, errorOf, freshDb } from "../helpers/db";

// The most important test (PRD 18): a user of organisation A asks for
// organisation B's data, in every table, and must get nothing.
let db: Db;
let orgTables: string[];

beforeAll(async () => {
  db = await freshDb();
  // Make sure every table has at least one row in each organisation.
  await db.asSystem((tx) =>
    tx.query(`insert into public.invitations (org_id, email, role) values
      ($1, 'newteacher@sunrise.test', 'teacher'), ($2, 'newteacher@brightfuture.test', 'teacher')`, [ID.orgA, ID.orgB]),
  );
  await db.asSystem(tx => tx.query(
    `insert into public.class_records(org_id,group_id,student_id,teacher_id,kind,day,status)
     values($1,$2,$3,$4,'attendance',current_date,'present'),($5,$6,$7,$8,'attendance',current_date,'present')`,
    [ID.orgA,ID.group8B,ID.aarav,ID.meenaA,ID.orgB,ID.groupB,ID.rohanB,ID.teacherB],
  ));
  await db.asSystem(tx=>tx.query(
    `insert into public.meeting_requests(org_id,group_id,student_id,parent_id,teacher_id,requested_day,note)
     values($1,$2,$3,$4,$5,current_date,'School discussion'),($6,$7,$8,$9,$10,current_date,'Coaching discussion')`,
    [ID.orgA,ID.group8B,ID.aarav,ID.ashaA,ID.meenaA,ID.orgB,ID.groupB,ID.rohanB,ID.parentB,ID.teacherB],
  ));
  orgTables = (
    await db.asSystem((tx) =>
      tx.query<{ table_name: string }>(`
        select table_name from information_schema.columns
        where table_schema = 'public' and column_name = 'org_id' order by 1`),
    )
  ).map((r) => r.table_name);
});
afterAll(() => db.close());

const DENIED = /row-level security|permission denied/;

const viewers = [
  ["admin of A", ID.adminA, ID.orgB],
  ["teacher of A", ID.meenaA, ID.orgB],
  ["parent of A", ID.ashaA, ID.orgB],
  ["admin of B", ID.adminB, ID.orgA],
  ["teacher of B", ID.teacherB, ID.orgA],
  ["parent of B", ID.parentB, ID.orgA],
] as const;

describe("organisation isolation: reading", () => {
  it("covers every table that has org_id", () => {
    expect(orgTables.length).toBeGreaterThanOrEqual(12);
  });

  for (const [label, user, otherOrg] of viewers) {
    it(`${label} reads zero rows of the other organisation in every table`, async () => {
      const leaks: string[] = [];
      for (const t of orgTables) {
        const [{ n }] = await as(db, user, (tx) =>
          tx.query<{ n: number }>(`select count(*)::int as n from public.${t} where org_id = $1`, [otherOrg]),
        );
        if (n > 0) leaks.push(`${t}: ${n}`);
      }
      expect(leaks).toEqual([]);
    });
  }

  it("the other organisation's rows really exist (so zero means blocked, not empty)", async () => {
    for (const t of orgTables) {
      const [{ n }] = await db.asSystem((tx) =>
        tx.query<{ n: number }>(`select count(*)::int as n from public.${t} where org_id = $1`, [ID.orgB]),
      );
      expect(n, t).toBeGreaterThan(0);
    }
  });

  it("an admin of A cannot see profiles of people who only belong to B", async () => {
    const rows = await as(db, ID.adminA, (tx) =>
      tx.query("select id from public.profiles where id = any($1::uuid[])", [[ID.adminB, ID.teacherB, ID.parentB]]),
    );
    expect(rows).toEqual([]);
  });

  it("a stranger with a login but no membership sees nothing anywhere", async () => {
    const [u] = await db.asSystem((tx) =>
      tx.query<{ id: string }>("insert into auth.users (email) values ('stranger@x.test') returning id"),
    );
    for (const t of orgTables) {
      const [{ n }] = await as(db, u.id, (tx) => tx.query<{ n: number }>(`select count(*)::int as n from public.${t}`));
      expect(n, t).toBe(0);
    }
  });

  it("anonymous (not logged in) cannot read any table", async () => {
    for (const t of [...orgTables, "profiles"]) {
      expect(await errorOf(as(db, null, (tx) => tx.query(`select 1 from public.${t} limit 1`))), t).toMatch(DENIED);
    }
  });
});

describe("organisation isolation: writing", () => {
  async function columnsOf(t: string): Promise<{ name: string; type: string }[]> {
    return db.asSystem((tx) =>
      tx.query<{ name: string; type: string }>(
        `select column_name as name, data_type as type from information_schema.columns
         where table_schema = 'public' and table_name = $1
           and is_generated = 'NEVER' and identity_generation is null order by ordinal_position`,
        [t],
      ),
    );
  }

  for (const [label, user, otherOrg] of viewers.filter(([l]) => l.startsWith("admin"))) {
    it(`${label} cannot insert a row into the other organisation in any table`, async () => {
      const allowed: string[] = [];
      for (const t of orgTables) {
        const cols = await columnsOf(t);
        const [row] = await db.asSystem((tx) =>
          tx.query<{ r: Record<string, unknown> }>(`select to_jsonb(x) as r from public.${t} x where org_id = $1 limit 1`, [
            otherOrg,
          ]),
        );
        const copy = { ...row.r };
        if (cols.some((c) => c.name === "id" && c.type === "uuid")) copy.id = crypto.randomUUID();
        const list = cols.map((c) => `"${c.name}"`).join(", ");
        const err = await errorOf(
          as(db, user, (tx) =>
            tx.query(`insert into public.${t} (${list}) select ${list} from jsonb_populate_record(null::public.${t}, $1)`, [
              JSON.stringify(copy),
            ]),
          ),
        );
        if (!err || !DENIED.test(err)) allowed.push(`${t}: ${err ?? "inserted!"}`);
      }
      expect(allowed).toEqual([]);
    });

    it(`${label} changes and deletes zero rows of the other organisation`, async () => {
      const touched: string[] = [];
      for (const t of orgTables) {
        const setCol = t === "organizations" ? "name" : "org_id";
        for (const stmt of [
          `update public.${t} set ${setCol} = ${setCol} where org_id = $1 returning 1`,
          `delete from public.${t} where org_id = $1 returning 1`,
        ]) {
          try {
            const rows = await as(db, user, (tx) => tx.query(stmt, [otherOrg]));
            if (rows.length > 0) touched.push(`${t}: ${stmt.split(" ")[0]} ${rows.length}`);
          } catch (e) {
            if (!DENIED.test((e as Error).message)) touched.push(`${t}: ${(e as Error).message}`);
          }
        }
      }
      expect(touched).toEqual([]);
    });
  }

  it("an admin of A cannot move an A row into organisation B", async () => {
    const err = await errorOf(
      as(db, ID.adminA, (tx) => tx.query("update public.students set org_id = $1 where id = $2", [ID.orgB, ID.aarav])),
    );
    expect(err).toMatch(DENIED);
  });

  it("an admin of A cannot enroll an A student into a B group, even by id", async () => {
    const err = await errorOf(
      as(db, ID.adminA, (tx) =>
        tx.query(
          "insert into public.enrollments (org_id, student_id, group_id, academic_year_id) values ($1, $2, $3, $4)",
          [ID.orgA, ID.kabir, ID.groupB, ID.yearA],
        ),
      ),
    );
    expect(err).not.toBeNull();
  });

  it("an admin of A cannot approve or reject a parent link of B", async () => {
    const [link] = await db.asSystem((tx) =>
      tx.query<{ id: string }>("select id from public.parent_links where org_id = $1 limit 1", [ID.orgB]),
    );
    expect(
      await errorOf(as(db, ID.adminA, (tx) => tx.query("select public.decide_parent_link($1, 'revoked', null)", [link.id]))),
    ).toMatch(/not_allowed/);
  });
});
