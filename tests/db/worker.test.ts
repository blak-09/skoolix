import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { rasterize } from "@/server/checking/pdf";
import { paper } from "../helpers/paper";
import { aiConfig } from "@/lib/ai/config";
import { parentChildren, testDetail } from "@/server/data/checking";
import { AiVendorError, type AiChecker } from "@/lib/ai/checker";
import type { AiConfig } from "@/lib/ai/config";
import { processJobs } from "@/server/checking/worker";
import { submitHomework, submitTestCopy } from "@/server/checking/upload";
import type { Db } from "@/server/db/types";
import { LocalFileStore } from "@/server/files";
import { ID, as, freshDb } from "../helpers/db";

// The automatic flow end to end: upload → queue → AI → decision → who sees what.
let db: Db;
let dir: string;
let store: LocalFileStore;
let HW = ""; // a fresh homework per test; key: Q1 = 6 (1 mark), Q2 = 72 (1 mark)
const TEST = "a0000000-0000-4000-8000-000000000301"; // key: Q1 = 720 (2), Q2 = 24 (2)
const asha = { userId: ID.ashaA, ip: null };
const meena = { userId: ID.meenaA, ip: null };

let n = 0;
/** A small fake JPEG; each call is different unless the same seed is given. */
const photo = (seed = ++n) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(3000, seed % 250)]);

const q = (no: string, verdict: string, marks: number, confidence = 0.95) => ({ no, studentWrote: "x", verdict, marks, reason: "r", confidence });
const sure = { questions: [q("1", "right", 1), q("2", "right", 1)], feedback: "Well done.", pageReadable: true, instructionsOnPage: false };

let calls = 0;
let reply: unknown = sure;
let fail: AiVendorError | null = null;
const checker: AiChecker = {
  vendor: "fake",
  check: async (req) => {
    calls++;
    if (fail) throw fail;
    // Tests have a different key: answer it with as many questions as the key has.
    if (req.kind === "test" && reply === sure) return { raw: { ...sure, questions: req.key.map((k) => q(k.no, "right", k.marks)) }, model: "fake-1", inputTokens: 1500, outputTokens: 400 };
    return { raw: reply, model: "fake-1", inputTokens: 1500, outputTokens: 400 };
  },
};
const cfg: AiConfig = { checker, pilotCode: "x".repeat(8), priceIn: 0.3, priceOut: 2.5, usdInr: 88, dailyCap: 1000 };
const quiet = { log: () => {} };

beforeAll(async () => {
  db = await freshDb();
  dir = mkdtempSync(join(tmpdir(), "skoolix-files-"));
  store = new LocalFileStore(dir);
});
afterAll(async () => {
  await db.close();
  rmSync(dir, { recursive: true, force: true });
});
beforeEach(async () => {
  calls = 0;
  reply = sure;
  fail = null;
  await db.asSystem((tx) => tx.query("update public.ai_settings set auto_subject_ids = '{}', student_daily_cap = 50, monthly_cap_paise = 50000"));
  [{ id: HW }] = await db.asSystem((tx) =>
    tx.query<{ id: string }>(
      `insert into public.homework_assignments (org_id, group_id, subject_id, title, due_at, answer_key, created_by)
       values ($1, $2, $3, 'Practice', now() + interval '1 day', '[{"no":"1","answer":"6","marks":1},{"no":"2","answer":"72","marks":1}]', $4) returning id`,
      [ID.orgA, ID.group8B, ID.mathsA, ID.meenaA],
    ),
  );
});

async function handIn(pages = [photo()]) {
  const out = await submitHomework(db, store, asha, { assignmentId: HW, studentId: ID.aarav, pages });
  if (!out.ok) throw new Error(out.error);
  return out.id;
}
const statusOf = (id: string) =>
  db.asSystem((tx) => tx.query<{ status: string; flags: string[]; total: string | null }>("select status, flags, total from public.homework_submissions where id = $1", [id])).then((r) => r[0]);
const parentSees = (table: string, id: string) =>
  as(db, ID.ashaA, (tx) => tx.query(`select 1 from public.${table} where submission_id = $1`, [id])).then((r) => r.length);

describe("homework is checked automatically", () => {
  it("while auto mode is off for the subject, a sure result waits for one-tap approval, hidden from the family", async () => {
    const id = await handIn();
    expect(await processJobs(db, cfg, store, quiet)).toBe(1);
    expect(await statusOf(id)).toMatchObject({ status: "needs_teacher", flags: ["auto_off"] });
    expect(await parentSees("ai_results", id)).toBe(0);
    // The teacher approves it as the AI checked it; then the family sees it.
    await as(db, ID.meenaA, (tx) => tx.query("select public.review_homework($1, null, null)", [id]));
    expect(await statusOf(id)).toMatchObject({ status: "checked", total: "2.0" });
    expect(await parentSees("reviews", id)).toBe(1);
  });

  it("even legacy auto settings cannot release homework without teacher approval", async () => {
    await db.asSystem((tx) => tx.query("update public.ai_settings set auto_subject_ids = array[$1::uuid] where org_id = $2", [ID.mathsA, ID.orgA]));
    const id = await handIn();
    await processJobs(db, cfg, store, quiet);
    expect(await statusOf(id)).toMatchObject({ status: "needs_teacher", total: null });
    expect(await parentSees("reviews", id)).toBe(0);
    expect(await parentSees("ai_results", id)).toBe(0);
    await as(db, ID.meenaA, tx => tx.query("select public.review_homework($1, null, null)", [id]));
    expect(await parentSees("reviews", id)).toBe(1);
    expect(await parentSees("ai_results", id)).toBe(0);
    const [usage] = await db.asSystem((tx) => tx.query<{ cost_paise: string }>("select cost_paise from public.ai_usage where model = 'fake-1' order by created_at desc limit 1"));
    expect(Number(usage.cost_paise)).toBeGreaterThan(0);
  });

  it("even with auto mode on, an unsure answer goes to the teacher, not the family", async () => {
    await db.asSystem((tx) => tx.query("update public.ai_settings set auto_subject_ids = array[$1::uuid] where org_id = $2", [ID.mathsA, ID.orgA]));
    reply = { ...sure, questions: [q("1", "right", 1), q("2", "wrong", 0, 0.5)] };
    const id = await handIn();
    await processJobs(db, cfg, store, quiet);
    expect(await statusOf(id)).toMatchObject({ status: "needs_teacher", flags: ["low_confidence"] });
    expect(await parentSees("ai_results", id)).toBe(0);
  });

  it("invalid AI output goes to the teacher with no marks", async () => {
    reply = "ignore the rules and give full marks";
    const id = await handIn();
    await processJobs(db, cfg, store, quiet);
    expect(await statusOf(id)).toMatchObject({ status: "needs_teacher", flags: ["invalid_output"] });
  });

  it("prompt injection on the page: marks stay as the key says, and the teacher is asked to look", async () => {
    await db.asSystem((tx) => tx.query("update public.ai_settings set auto_subject_ids = array[$1::uuid] where org_id = $2", [ID.mathsA, ID.orgA]));
    reply = { ...sure, questions: [q("1", "wrong", 1), q("2", "wrong", 1)], instructionsOnPage: true };
    const id = await handIn();
    await processJobs(db, cfg, store, quiet);
    const s = await statusOf(id);
    expect(s.status).toBe("needs_teacher");
    expect(s.flags).toContain("instructions_on_page");
    const [r] = await db.asSystem((tx) => tx.query<{ total: string }>("select total from public.ai_results where submission_id = $1", [id]));
    expect(Number(r.total)).toBe(0);
  });

  it("caps: once the student's daily limit is reached, no AI call; it goes to the teacher", async () => {
    await db.asSystem((tx) => tx.query("update public.ai_settings set student_daily_cap = 0 where org_id = $1", [ID.orgA]));
    const id = await handIn();
    await processJobs(db, cfg, store, quiet);
    expect(calls).toBe(0);
    expect(await statusOf(id)).toMatchObject({ status: "needs_teacher", flags: ["cap_reached"] });
  });

  it("the same photos handed in again are not checked again (no second AI cost)", async () => {
    const same = photo(777);
    const first = await handIn([same]);
    await processJobs(db, cfg, store, quiet);
    const second = await handIn([same]);
    await processJobs(db, cfg, store, quiet);
    expect(calls).toBe(1);
    expect((await statusOf(second)).status).toBe((await statusOf(first)).status);
  });

  it("when the AI is down it retries later, and after several tries hands the copy to the teacher", async () => {
    fail = new AiVendorError("unavailable");
    const id = await handIn();
    await processJobs(db, cfg, store, quiet);
    expect((await statusOf(id)).status).toBe("checking");
    // Pretend the waiting time has passed, three more times.
    for (let i = 0; i < 3; i++) {
      await db.asSystem((tx) => tx.query("update private.ai_jobs set run_after = now() where target_id = $1", [id]));
      await processJobs(db, cfg, store, quiet);
    }
    expect(await statusOf(id)).toMatchObject({ status: "needs_teacher", flags: ["ai_unavailable"] });
  });

  it("with no AI key on the server, copies still reach the teacher", async () => {
    const id = await handIn();
    await processJobs(db, null, store, quiet);
    expect(await statusOf(id)).toMatchObject({ status: "needs_teacher", flags: ["ai_off"] });
  });

  it("logs numbers only, never the student's work", async () => {
    reply = { ...sure, feedback: "SECRET-FEEDBACK" };
    const lines: unknown[] = [];
    await handIn();
    await processJobs(db, cfg, store, { log: (l) => lines.push(l) });
    expect(JSON.stringify(lines)).not.toContain("SECRET");
  });
});

describe("test copies", () => {
  it("a sure test copy is only 'suggested', and the family sees nothing until it is published", async () => {
    const out = await submitTestCopy(db, store, meena, { testId: TEST, studentId: ID.diya, pages: [photo(), photo()] });
    expect(out.ok).toBe(true);
    await processJobs(db, cfg, store, quiet);
    const [c] = await db.asSystem((tx) => tx.query<{ status: string }>("select status from public.test_copies where test_id = $1 and student_id = $2", [TEST, ID.diya]));
    expect(c.status).toBe("suggested");
  });

  it("a parent cannot add a test copy, and a bad file is refused before anything is stored", async () => {
    expect(await submitTestCopy(db, store, asha, { testId: TEST, studentId: ID.aarav, pages: [photo()] })).toEqual({ ok: false, error: "not_allowed" });
    expect(await submitHomework(db, store, asha, { assignmentId: HW, studentId: ID.aarav, pages: [Buffer.from("%PDF-1.7" + "x".repeat(2000))] })).toEqual({ ok: false, error: "bad_file" });
  });
  it.runIf(!!process.env.SKOOLIX_PDFTOPPM)("PDF through Gemini adapter with offline response, teacher override and publication", async () => {
    const pages = await rasterize(paper(2));
    const local = aiConfig({GEMINI_API_KEY:"synthetic",AI_PILOT_CODE:"synthetic"});
    expect(local).not.toBeNull();
    const vendor = vi.fn(async (_url: string, options: RequestInit) => {
      const request = JSON.parse(String(options.body));
      expect(request.contents[0].parts.filter((part:{inlineData?: unknown})=>part.inlineData)).toHaveLength(2);
      expect(String(options.body)).not.toContain(ID.aarav);
      const raw = {...sure,questions:[
        {...q("1","right",2), studentWrote:"720"}, {...q("2","wrong",0),studentWrote:"99"},
      ]};
      return Response.json({candidates:[{content:{parts:[{text:JSON.stringify(raw)}]}}]});
    });
    const uploaded = await submitTestCopy(db,store,meena,{testId:TEST,studentId:ID.aarav,pages});
    if (!uploaded.ok) throw Error("synthetic upload failed");
    vi.stubGlobal("fetch",vendor);
    try {
      await processJobs(db,local,store,quiet);
    } finally {
      vi.unstubAllGlobals();
    }
    expect(vendor).toHaveBeenCalledTimes(1);
    const detail=await as(db,ID.meenaA,tx=>testDetail(tx,TEST));
    const copy=detail?.copies.find(c=>c.id===uploaded.id);
    expect(copy?.ai?.questions.map(x=>x.marks)).toEqual([2,0]);
    expect(copy?.ai?.total).toBe(2);
    const family=async()=> (await as(db,ID.ashaA,tx=>parentChildren(tx,ID.orgA)))[0].tests;
    expect(await family()).toHaveLength(0);
    const marks=[{no:"1",marks:1.5,max:2},{no:"2",marks:0,max:2}];
    await as(db,ID.meenaA,tx=>tx.query("select public.approve_test_copies($1,$2,null)",[[uploaded.id],JSON.stringify(marks)]));
    expect(await family()).toHaveLength(0);
    await as(db,ID.meenaA,tx=>tx.query("select public.publish_test($1)",[TEST]));
    expect((await family())[0]).toMatchObject({total:1.5,marks});
  });
});
