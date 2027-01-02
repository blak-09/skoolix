import {assessmentReport} from "@/server/data/assessment-report";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { homeworkDetail, parentChildren, teacherHomework, teacherTests, teachOptions, testDetail } from "@/server/data/checking";
import type { Db } from "@/server/db/types";
import { ID, as, freshDb } from "../helpers/db";

// The reads behind the real teacher and parent screens, run as each person (RLS on).
let db: Db;
const HW_A = "a0000000-0000-4000-8000-000000000101";
const TEST_A = "a0000000-0000-4000-8000-000000000301";
const TEST_B = "b0000000-0000-4000-8000-000000000301";

beforeAll(async () => {
  db = await freshDb();
});
afterAll(async () => {
  await db.close();
});

describe("teacher screens", () => {
  it("Meena sees only her own class and subject to post to", async () => {
    const opts = await as(db, ID.meenaA, (tx) => teachOptions(tx, ID.orgA));
    expect(opts.map((o) => [o.groupId, o.subjectId])).toEqual([["a0000000-0000-4000-8000-0000000000c1", "a0000000-0000-4000-8000-0000000000d1"]]);
  });

  it("the lists count what needs the teacher", async () => {
    const [hw] = await as(db, ID.meenaA, (tx) => teacherHomework(tx, ID.orgA));
    expect(hw).toMatchObject({ id: HW_A, students: 2, handedIn: 2, checked: 1, look: 1 });
    const tests = await as(db, ID.meenaA, (tx) => teacherTests(tx, ID.orgA));
    expect(tests.map((t) => t.id)).toEqual([TEST_A]);
    expect(tests[0]).toMatchObject({ copies: 1, suggested: 1 });
  });

  it("a teacher of another class, or another school, gets nothing back", async () => {
    expect(await as(db, ID.raviA, (tx) => teacherHomework(tx, ID.orgA))).toEqual([]);
    expect(await as(db, ID.raviA, (tx) => homeworkDetail(tx, HW_A))).toBeNull();
    expect(await as(db, ID.meenaA, (tx) => testDetail(tx, TEST_B))).toBeNull();
  });

  it("the detail lists every student, handed in or not, with the AI suggestion for the teacher", async () => {
    const t = await as(db, ID.meenaA, (tx) => testDetail(tx, TEST_A));
    expect(t?.copies.map((c) => c.status).sort()).toEqual(["not_submitted", "suggested"]);
    expect(t?.copies.find((c) => c.status === "suggested")?.ai?.total).toBeTypeOf("number");
  });
});

describe("parent screen", () => {
  it("Asha sees her own child only, and no test until it is published", async () => {
    const kids = await as(db, ID.ashaA, (tx) => parentChildren(tx, ID.orgA));
    expect(kids.map((k) => k.studentId)).toEqual([ID.aarav]);
    expect(kids[0].tests).toEqual([]);
    // Only checked homework shows marks; nothing in the parent view carries AI output.
    expect(JSON.stringify(kids)).not.toContain("confidence");
  });

  it("after approval and publishing, the parent sees the teacher-approved marks", async () => {
    await db.asSystem(tx=>tx.query("insert into private.account_settings(user_id,updates) values($1,true)",[ID.ashaA]));
    const queued=()=>db.asSystem(tx=>tx.query("select id from private.delivery where template='result'"));
    await as(db, ID.meenaA, async (tx) => {
      const ids = (await tx.query<{ id: string }>("select id from public.test_copies where test_id = $1 and status = 'suggested'", [TEST_A])).map((r) => r.id);
      await tx.query("select public.approve_test_copies($1, null, null)", [ids]);
      // Approved is not enough.
      return ids;
    });
    expect((await as(db, ID.ashaA, (tx) => parentChildren(tx, ID.orgA)))[0].tests).toEqual([]);
    expect(await queued()).toHaveLength(0);
    await as(db, ID.meenaA, (tx) => tx.query("select public.publish_test($1)", [TEST_A]));
    const [kid] = await as(db, ID.ashaA, (tx) => parentChildren(tx, ID.orgA));
    expect(kid.tests).toHaveLength(1);
    expect(kid.tests[0].total).toBeTypeOf("number");
    expect(await queued()).toHaveLength(1);
    await as(db, ID.meenaA, tx=>tx.query("select public.reopen_test_copy($1)",[kid.tests[0].id]));
    expect(await queued()).toHaveLength(0);
  });

  it("a parent whose link is still pending sees no child", async () => {
    expect(await as(db, ID.vikramA, (tx) => parentChildren(tx, ID.orgA))).toEqual([]);
  });
});

it("staff reports respect school, teaching group and unreleased marks",async()=>{
  const rows=await as(db,ID.meenaA,tx=>assessmentReport(tx,ID.orgA,"teacher"));
  expect(rows.length).toBeGreaterThan(0);
  expect(rows.every(r=>r.status==="Published"||r.total===null)).toBe(true);
  expect(rows.some(r=>r.studentId===ID.aarav)).toBe(true);
  for(const id of [ID.ashaA,ID.teacherB,ID.raviA]){
    expect(await as(db,id,tx=>assessmentReport(tx,ID.orgA,"teacher"))).toEqual([]);
    expect(await as(db,id,tx=>assessmentReport(tx,ID.orgA,"admin"))).toEqual([]);
  }
  expect((await as(db,ID.adminA,tx=>assessmentReport(tx,ID.orgA,"admin"))).length).toBeGreaterThan(0);
});
