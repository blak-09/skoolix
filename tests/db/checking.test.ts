import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "@/server/db/types";
import { ID, as, errorOf, freshDb } from "../helpers/db";

// Homework and tests (0005_checking.sql): who sees what, and who may do what.
let db: Db;
beforeAll(async () => {
  db = await freshDb();
});
afterAll(() => db.close());

const HW = "a0000000-0000-4000-8000-000000000101";
const TEST = "a0000000-0000-4000-8000-000000000301";
const COPY = "a0000000-0000-4000-8000-000000000401";
const file = (page = 1, org: string = ID.orgA) => ({ path: `${org}/hw/${crypto.randomUUID()}.jpg`, page, mime: "image/jpeg", bytes: 2000, sha256: "f".repeat(64) });
const count = (user: string | null, sql: string, params: unknown[] = []) =>
  as(db, user, (tx) => tx.query<{ n: number }>(`select count(*)::int as n from (${sql}) x`, params)).then((r) => r[0].n);

describe("handing in homework", () => {
  it("an approved parent hands in for their own child, and the AI check is queued", async () => {
    const id = await as(db, ID.ashaA, (tx) => tx.query<{ id: string }>("select public.start_submission($1, $2) as id", [HW, ID.aarav])).then((r) => r[0].id);
    const [{ s }] = await as(db, ID.ashaA, (tx) => tx.query<{ s: string }>("select public.add_copy_files($1, null, $2) as s", [id, JSON.stringify([file(1), file(2)])]));
    expect(s).toBe("checking");
    const jobs = await db.asSystem((tx) => tx.query("select * from private.ai_jobs where target_id = $1 and status = 'queued'", [id]));
    expect(jobs).toHaveLength(1);
  });

  it("a parent cannot hand in for another child, and a pending parent cannot hand in at all", async () => {
    expect(await errorOf(as(db, ID.ashaA, (tx) => tx.query("select public.start_submission($1, $2)", [HW, ID.diya])))).toMatch(/not_allowed/);
    expect(await errorOf(as(db, ID.vikramA, (tx) => tx.query("select public.start_submission($1, $2)", [HW, ID.aarav])))).toMatch(/not_allowed/);
  });

  it("a photo path outside the organisation's folder is refused", async () => {
    const id = await as(db, ID.ashaA, (tx) => tx.query<{ id: string }>("select public.start_submission($1, $2) as id", [HW, ID.aarav])).then((r) => r[0].id);
    expect(await errorOf(as(db, ID.ashaA, (tx) => tx.query("select public.add_copy_files($1, null, $2)", [id, JSON.stringify([file(1, ID.orgB)])])))).toMatch(/invalid_files/);
  });

  it("teacher-only homework skips the AI and goes straight to the teacher", async () => {
    const [{ id: hw }] = await as(db, ID.meenaA, (tx) =>
      tx.query<{ id: string }>(
        `insert into public.homework_assignments (org_id, group_id, subject_id, title, due_at, answer_key, check_mode, created_by)
         values ($1, $2, $3, 'Essay', now() + interval '1 day', '[{"no":"1","answer":"any","marks":5}]', 'teacher_only', $4) returning id`,
        [ID.orgA, ID.group8B, ID.mathsA, ID.meenaA],
      ),
    );
    const id = await as(db, ID.ashaA, (tx) => tx.query<{ id: string }>("select public.start_submission($1, $2) as id", [hw, ID.aarav])).then((r) => r[0].id);
    const [{ s }] = await as(db, ID.ashaA, (tx) => tx.query<{ s: string }>("select public.add_copy_files($1, null, $2) as s", [id, JSON.stringify([file()])]));
    expect(s).toBe("needs_teacher");
    expect(await db.asSystem((tx) => tx.query("select 1 from private.ai_jobs where target_id = $1", [id]))).toHaveLength(0);
  });

  it("the answer key is checked once, when the homework is posted, and sets the total marks", async () => {
    const post = (key: unknown) =>
      as(db, ID.meenaA, (tx) =>
        tx.query<{ max_marks: string }>(
          `insert into public.homework_assignments (org_id, group_id, subject_id, title, due_at, answer_key, created_by)
           values ($1, $2, $3, 'K', now(), $4, $5) returning max_marks`,
          [ID.orgA, ID.group8B, ID.mathsA, JSON.stringify(key), ID.meenaA],
        ),
      );
    expect(await errorOf(post([{ no: "1", answer: "", marks: 1 }]))).toMatch(/invalid_answer_key/);
    expect(await errorOf(post([{ no: "1", answer: "a", marks: 1 }, { no: "1", answer: "b", marks: 1 }]))).toMatch(/invalid_answer_key/);
    expect(Number((await post([{ no: "1", answer: "a", marks: 2 }, { no: "2", answer: "b", marks: 1.5 }]))[0].max_marks)).toBe(3.5);
  });

  it("a teacher sees only the groups they teach", async () => {
    expect(await count(ID.meenaA, "select 1 from public.homework_submissions where group_id = $1", [ID.group8B])).toBeGreaterThan(0);
    expect(await count(ID.raviA, "select 1 from public.homework_submissions where group_id = $1", [ID.group8B])).toBe(0);
    expect(await count(ID.raviA, "select 1 from public.ai_results where group_id = $1", [ID.group8B])).toBe(0);
  });
});

describe("tests: the teacher approves before any family sees anything", () => {
  it("a parent never sees an unapproved copy, its photos or the AI's suggestion", async () => {
    expect(await count(ID.ashaA, "select 1 from public.test_copies where id = $1", [COPY])).toBe(0);
    expect(await count(ID.ashaA, "select 1 from public.ai_results where test_copy_id = $1", [COPY])).toBe(0);
    expect(await count(ID.ashaA, "select 1 from public.copy_files where test_copy_id = $1", [COPY])).toBe(0);
    expect(await count(ID.ashaA, "select 1 from public.tests where id = $1", [TEST])).toBe(0);
  });

  it("one tap approves the confident copies only; a copy that needs the teacher is left for them", async () => {
    // A second copy the AI was not sure about.
    const [{ id: unsure }] = await db.asSystem((tx) =>
      tx.query<{ id: string }>(
        `insert into public.test_copies (org_id, test_id, student_id, group_id, status) values ($1, $2, $3, $4, 'needs_teacher') returning id`,
        [ID.orgA, TEST, ID.diya, ID.group8B],
      ),
    );
    const [{ n }] = await as(db, ID.meenaA, (tx) => tx.query<{ n: number }>("select public.approve_test_copies($1, null, null) as n", [[COPY, unsure]]));
    expect(n).toBe(1);
    const rows = await as(db, ID.meenaA, (tx) => tx.query<{ id: string; status: string }>("select id, status from public.test_copies where test_id = $1", [TEST]));
    expect(rows.find((r) => r.id === COPY)?.status).toBe("approved");
    expect(rows.find((r) => r.id === unsure)?.status).toBe("needs_teacher");
  });

  it("approved is still not visible; after publishing the family sees marks, never the AI output", async () => {
    expect(await count(ID.ashaA, "select 1 from public.reviews where test_copy_id = $1", [COPY])).toBe(0);
    await as(db, ID.meenaA, (tx) => tx.query("select public.publish_test($1)", [TEST]));
    expect(await count(ID.ashaA, "select 1 from public.test_copies where id = $1", [COPY])).toBe(1);
    expect(await count(ID.ashaA, "select 1 from public.reviews where test_copy_id = $1", [COPY])).toBe(1);
    expect(await count(ID.ashaA, "select 1 from public.ai_results where test_copy_id = $1", [COPY])).toBe(0);
    // The pending father still sees nothing.
    expect(await count(ID.vikramA, "select 1 from public.test_copies where id = $1", [COPY])).toBe(0);
  });

  it("marks above the maximum are refused, and a teacher of another group cannot approve", async () => {
    await as(db, ID.meenaA, (tx) => tx.query("select public.reopen_test_copy($1)", [COPY]));
    expect(await count(ID.ashaA, "select 1 from public.test_copies where id = $1", [COPY])).toBe(0);
    const bad = JSON.stringify([{ no: "1", marks: 3, max: 2 }]);
    expect(await errorOf(as(db, ID.meenaA, (tx) => tx.query("select public.approve_test_copies($1, $2, null)", [[COPY], bad])))).toMatch(/invalid_marks/);
    const ok = JSON.stringify([{ no: "1", marks: 2, max: 2 }, { no: "2", marks: 2, max: 2 }]);
    expect(await errorOf(as(db, ID.raviA, (tx) => tx.query("select public.approve_test_copies($1, $2, null)", [[COPY], ok])))).toMatch(/not_allowed/);
  });
});

describe("audit and settings", () => {
  it("a teacher's change of marks is audited", async () => {
    const sub = "a0000000-0000-4000-8000-000000000202";
    await as(db, ID.meenaA, (tx) => tx.query("select public.review_homework($1, $2, 'Show working')", [sub, JSON.stringify([{ no: "1", marks: 1, max: 1 }, { no: "2", marks: 0, max: 1 }])]));
    const rows = await db.asSystem((tx) =>
      tx.query<{ table_name: string; actor_id: string }>("select table_name, actor_id from public.audit_log where table_name in ('reviews', 'homework_submissions') and actor_id = $1", [ID.meenaA]),
    );
    expect(rows.map((r) => r.table_name)).toEqual(expect.arrayContaining(["reviews", "homework_submissions"]));
  });

  it("an admin can set caps but cannot switch on auto mode (that waits for the accuracy test)", async () => {
    expect(await errorOf(as(db, ID.adminA, (tx) => tx.query("update public.ai_settings set monthly_cap_paise = 20000 where org_id = $1", [ID.orgA])))).toBeNull();
    expect(await errorOf(as(db, ID.adminA, (tx) => tx.query("update public.ai_settings set auto_subject_ids = array[$2::uuid] where org_id = $1", [ID.orgA, ID.mathsA])))).toMatch(/permission denied/);
  });

  it("parents and teachers cannot read the AI cost log; only the admin can", async () => {
    expect(await count(ID.ashaA, "select 1 from public.ai_usage")).toBe(0);
    expect(await count(ID.meenaA, "select 1 from public.ai_usage")).toBe(0);
    expect(await count(ID.adminA, "select 1 from public.ai_usage")).toBeGreaterThan(0);
  });
});
