import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "@/server/db/types";
import { ID, as, errorOf, freshDb, newUser } from "../helpers/db";

let db: Db;
beforeAll(async () => {
  db = await freshDb();
});
afterAll(() => db.close());

const request = (user: string, code: string, admission: string, rel = "father") =>
  as(db, user, (tx) =>
    tx.query<{ status: string }>("select public.request_parent_link($1, $2, $3, $4, $5) as status", [
      code,
      admission,
      rel,
      "Test Parent",
      "9876543210",
    ]),
  ).then((r) => r[0].status);

const accept = (user: string, code: string) =>
  as(db, user, (tx) => tx.query("select public.accept_notice_by_code($1, '2026-12-draft-1', true, false)", [code]));

describe("parent join flow", () => {
  it("joining without accepting the privacy notice fails", async () => {
    const u = await newUser(db, "noconsent@parents.test");
    expect(await errorOf(request(u, "SUNRSE", "S-1002"))).toMatch(/consent_required/);
    const links = await db.asSystem((tx) => tx.query("select 1 from public.parent_links where parent_id = $1", [u]));
    expect(links).toEqual([]);
  });

  it("with consent, the request waits for approval and shows no data yet", async () => {
    const u = await newUser(db, "diya.mum@parents.test");
    await accept(u, "sunrse"); // codes are not case-sensitive
    expect(await request(u, "SUNRSE", "S-1002", "mother")).toBe("pending");
    const students = await as(db, u, (tx) => tx.query("select 1 from public.students"));
    expect(students).toEqual([]);
  });

  it("records consent choices separately (not bundled), with version and time", async () => {
    const u = await newUser(db, "choices@parents.test");
    await accept(u, "SUNRSE");
    const rows = await as(db, u, (tx) =>
      tx.query<{ scope: string; action: string; notice_version: string; has_time: boolean }>(
        "select scope, action, notice_version, created_at is not null as has_time from public.consents order by scope",
      ),
    );
    expect(rows).toEqual([
      { scope: "ai_checking", action: "accepted", notice_version: "2026-12-draft-1", has_time: true },
      { scope: "privacy_notice", action: "accepted", notice_version: "2026-12-draft-1", has_time: true },
      { scope: "whatsapp_alerts", action: "withdrawn", notice_version: "2026-12-draft-1", has_time: true },
    ]);
  });

  it("a wrong code and a wrong admission number give the same answer", async () => {
    const u = await newUser(db, "guess@parents.test");
    await accept(u, "SUNRSE");
    expect(await errorOf(request(u, "SUNRSE", "NOPE-1"))).toMatch(/no_match/);
    expect(await errorOf(request(u, "ZZZZZZ", "S-1001"))).toMatch(/no_match/);
  });

  it("a code of organisation B never links to a student of A", async () => {
    const u = await newUser(db, "crossorg@parents.test");
    await accept(u, "BRIGHT");
    expect(await errorOf(request(u, "BRIGHT", "S-1001"))).toMatch(/no_match/);
  });

  it("mother and father each link to the same child, and both can be approved", async () => {
    const mum = await newUser(db, "kabir.mum@parents.test");
    const dad = await newUser(db, "kabir.dad@parents.test");
    for (const [u, rel] of [
      [mum, "mother"],
      [dad, "father"],
    ] as const) {
      await accept(u, "SUNRSE");
      await request(u, "SUNRSE", "S-0901", rel);
      await as(db, ID.adminA, (tx) =>
        tx.query("select public.decide_parent_link(id, 'approved', null) from public.parent_links where parent_id = $1", [u]),
      );
    }
    for (const u of [mum, dad]) {
      const rows = await as(db, u, (tx) => tx.query<{ id: string }>("select id from public.students"));
      expect(rows.map((r) => r.id)).toEqual([ID.kabir]);
    }
  });

  it("rejecting needs a reason", async () => {
    const u = await newUser(db, "noreason@parents.test");
    await accept(u, "SUNRSE");
    await request(u, "SUNRSE", "S-1001");
    expect(
      await errorOf(
        as(db, ID.adminA, (tx) =>
          tx.query("select public.decide_parent_link(id, 'rejected', '  ') from public.parent_links where parent_id = $1", [u]),
        ),
      ),
    ).toMatch(/reason_required/);
  });

  it("a staff invitation becomes a membership only for the invited email", async () => {
    await as(db, ID.adminA, (tx) =>
      tx.query("insert into public.invitations (org_id, email, role) values ($1, 'new.teacher@sunrise.test', 'teacher')", [ID.orgA]),
    );
    const other = await newUser(db, "someone.else@sunrise.test");
    expect((await as(db, other, (tx) => tx.query<{ n: number }>("select public.claim_invitations() as n")))[0].n).toBe(0);
    const invited = await newUser(db, "new.teacher@sunrise.test");
    expect((await as(db, invited, (tx) => tx.query<{ n: number }>("select public.claim_invitations() as n")))[0].n).toBe(1);
    const m = await as(db, invited, (tx) => tx.query<{ role: string }>("select role from public.memberships"));
    expect(m).toEqual([{ role: "teacher" }]);
  });

  it("only a platform admin can create an organisation", async () => {
    expect(
      await errorOf(as(db, ID.adminA, (tx) => tx.query("select public.create_organization('X School', 'school', 'x@x.test')"))),
    ).toMatch(/not_allowed/);
    const [{ id }] = await as(db, ID.founder, (tx) =>
      tx.query<{ id: string }>("select public.create_organization('Green Valley School', 'school', 'head@greenvalley.test') as id"),
    );
    const [org] = await db.asSystem((tx) =>
      tx.query<{ join_code: string; years: number; subjects: number }>(
        `select join_code, (select count(*)::int from public.academic_years where org_id = o.id) years,
                (select count(*)::int from public.subjects where org_id = o.id) subjects
         from public.organizations o where id = $1`,
        [id],
      ),
    );
    expect(org.join_code).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
    expect(org.years).toBe(1);
    expect(org.subjects).toBe(5);
  });
});

describe("audit log", () => {
  it("records who approved a parent link, old and new status, and the IP", async () => {
    const u = await newUser(db, "audited@parents.test");
    await accept(u, "SUNRSE");
    await request(u, "SUNRSE", "S-1002");
    await as(db, ID.meenaA, (tx) =>
      tx.query("select public.decide_parent_link(id, 'approved', null) from public.parent_links where parent_id = $1", [u]),
    );
    const [entry] = await as(db, ID.adminA, (tx) =>
      tx.query<{ actor_id: string; details: { status: { from: string; to: string } }; ip: string }>(
        `select actor_id, details, ip from public.audit_log
         where table_name = 'parent_links' and action = 'update' order by id desc limit 1`,
      ),
    );
    expect(entry.actor_id).toBe(ID.meenaA);
    expect(entry.details.status).toEqual({ from: "pending", to: "approved" });
    expect(entry.ip).toBe("203.0.113.7");
  });

  it("records consent changes and role changes", async () => {
    const rows = await as(db, ID.adminA, (tx) =>
      tx.query<{ table_name: string }>("select distinct table_name from public.audit_log where table_name in ('consents', 'memberships')"),
    );
    expect(rows.map((r) => r.table_name).sort()).toEqual(["consents", "memberships"]);
  });

  it("does not copy names into the log", async () => {
    await as(db, ID.adminA, (tx) => tx.query("update public.students set full_name = 'Diya S.' where id = $1", [ID.diya]));
    const [entry] = await as(db, ID.adminA, (tx) =>
      tx.query<{ details: object }>("select details from public.audit_log where table_name = 'students' order by id desc limit 1"),
    );
    expect(entry.details).toEqual({ changed: ["full_name"] });
    expect(JSON.stringify(entry.details)).not.toContain("Diya");
  });

  it("cannot be edited or deleted, not even by the database owner", async () => {
    expect(await errorOf(db.asSystem((tx) => tx.query("update public.audit_log set action = 'x'")))).toMatch(/append-only/);
    expect(await errorOf(db.asSystem((tx) => tx.query("delete from public.audit_log")))).toMatch(/append-only/);
    expect(await errorOf(db.asSystem((tx) => tx.query("truncate public.audit_log")))).toMatch(/append-only/);
    expect(await errorOf(as(db, ID.adminA, (tx) => tx.query("delete from public.audit_log")))).toMatch(/permission denied/);
  });

  it("consent records cannot be rewritten; withdrawing is a new row", async () => {
    expect(await errorOf(db.asSystem((tx) => tx.query("update public.consents set action = 'withdrawn'")))).toMatch(/append-only/);
  });

  it("an admin of A sees only A's audit entries", async () => {
    const rows = await as(db, ID.adminA, (tx) =>
      tx.query<{ org_id: string }>("select distinct org_id from public.audit_log"),
    );
    expect(rows).toEqual([{ org_id: ID.orgA }]);
  });
});
