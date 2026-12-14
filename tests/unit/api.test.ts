import { beforeEach, describe, expect, it } from "vitest";
import {
  approveTestCopy,
  configureApi,
  excuseHomework,
  getChildren,
  getNotifications,
  getParentHome,
  getRoster,
  getTeacherToday,
  saveAttendance,
  type Role,
} from "@/lib/api";
import { ApiError, userIdFor } from "@/lib/api/client";
import { getDb, setDbForTests } from "@/lib/api/store";
import { createDemoDb, DEMO } from "@/lib/fixtures/build";
import type { ForcedState } from "@/lib/demo/settings";

const TODAY = new Date("2026-12-14T10:00:00+05:30");
let role: Role = "parent";
let forced: ForcedState = "none";
const as = (r: Role) => (role = r);

beforeEach(() => {
  setDbForTests(createDemoDb({ orgType: "school", today: TODAY }));
  role = "parent";
  forced = "none";
  configureApi({
    delay: [0, 0],
    context: () => ({ orgType: "school", forced, viewer: { role, userId: userIdFor(role), studentId: DEMO.childIds[0] } }),
  });
});

describe("sample data", () => {
  it("is the same every time for the same seed and date", () => {
    const a = createDemoDb({ today: TODAY });
    const b = createDemoDb({ today: TODAY });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it("has 8 students per section (classes 6 to 12), 24 teachers and homework in every status", () => {
    const db = createDemoDb({ today: TODAY });
    expect(db.groups).toHaveLength(12); // 6 A … 10 B, plus 11 A and 12 A
    expect(db.students).toHaveLength(96);
    expect(db.teachers).toHaveLength(24);
    const statuses = new Set(db.submissions.map((s) => s.status));
    for (const s of ["not_submitted", "checking", "checked", "needs_teacher", "excused", "late"]) expect(statuses).toContain(s);
  });

  it("the coaching variant uses batches", () => {
    const db = createDemoDb({ orgType: "coaching", today: TODAY });
    expect(db.org.type).toBe("coaching");
    expect(db.groups.every((g) => g.kind === "batch")).toBe(true);
  });

  it("never shows parents an unapproved test (the in-review test has no reviews)", () => {
    const db = createDemoDb({ today: TODAY });
    const inReview = db.tests.filter((t) => t.status === "in_review");
    expect(inReview.length).toBeGreaterThan(0);
    for (const t of inReview) expect(db.copies.filter((c) => c.testId === t.id).every((c) => !c.review)).toBe(true);
  });
});

describe("who sees what", () => {
  it("a parent sees only approved children", async () => {
    const kids = await getChildren();
    expect(kids.map((k) => k.student.id).sort()).toEqual([...DEMO.childIds].sort());
  });

  it("a parent cannot open another child's home", async () => {
    await expect(getParentHome("s-9a-1")).rejects.toBeInstanceOf(ApiError);
  });

  it("a parent's home does not include marks of an unapproved test", async () => {
    const home = (await getParentHome(DEMO.childIds[0]))!;
    expect(home.latestMarks.every((m) => m.test.status === "published")).toBe(true);
    expect(home.latestMarks.some((m) => m.test.title.startsWith("Unit test 3"))).toBe(false);
  });

  it("a teacher sees only their own groups", async () => {
    as("teacher");
    await expect(getRoster("g-8b")).resolves.toHaveLength(8);
    await expect(getRoster("g-10a")).rejects.toBeInstanceOf(ApiError);
  });

  it("a parent cannot read a class roster", async () => {
    await expect(getRoster("g-8b")).rejects.toBeInstanceOf(ApiError);
  });
});

describe("cross-screen effects", () => {
  it("saving attendance with an absent child alerts that child's parent once", async () => {
    as("teacher");
    const roster = await getRoster("g-8b");
    const marks = Object.fromEntries(roster.map((s) => [s.id, s.id === DEMO.childIds[0] ? "absent" : "present"] as const));
    const res = await saveAttendance("g-8b", "2026-12-14", marks);
    expect(res).toEqual({ absent: 1, parentsAlerted: 1 });
    as("parent");
    const n = await getNotifications();
    expect(n[0]).toMatchObject({ kind: "absent", studentId: DEMO.childIds[0], read: false });
  });

  it("approving a test copy makes the parent see the marks", async () => {
    const db = await getDb("school");
    const test = db.tests.find((t) => t.status === "in_review")!;
    const copy = db.copies.find((c) => c.testId === test.id && c.studentId === DEMO.childIds[0])!;
    let home = (await getParentHome(DEMO.childIds[0]))!;
    expect(home.latestMarks.some((m) => m.test.id === test.id)).toBe(false);

    as("teacher");
    const marks = Object.fromEntries(copy.ai.questions.map((q) => [q.qNo, q.marks]));
    await approveTestCopy(copy.id, marks, "Good work");

    as("parent");
    home = (await getParentHome(DEMO.childIds[0]))!;
    expect(home.latestMarks.some((m) => m.test.id === test.id)).toBe(true);
    expect((await getNotifications())[0].kind).toBe("marks_published");
    expect(db.audit[0].action).toBe("test.approve");
  });

  it("a teacher cannot give more marks than a question allows", async () => {
    const db = await getDb("school");
    const copy = db.copies.find((c) => c.status === "ai_done")!;
    as("teacher");
    await expect(approveTestCopy(copy.id, { 1: 99 }, "")).rejects.toMatchObject({ code: "invalid" });
  });

  it("excusing homework after the not-done alert sends one short correction", async () => {
    const db = await getDb("school");
    const sub = db.submissions.find((s) => s.studentId === DEMO.childIds[0] && s.notDoneAlertSent)!;
    as("teacher");
    await excuseHomework(sub.id, "Unwell");
    expect(sub.status).toBe("excused");
    as("parent");
    expect((await getNotifications())[0].kind).toBe("homework_excused");
  });

  it("the teacher's Today screen counts work waiting for them", async () => {
    as("teacher");
    const t = (await getTeacherToday())!;
    expect(t.copiesToReview).toBe(8);
    expect(t.pendingParents).toBeGreaterThan(0);
    expect(t.classes.map((c) => c.group.name)).toEqual(expect.arrayContaining(["8 B", "8 A", "9 A"]));
  });
});

describe("demo tools forced states", () => {
  it("empty returns an empty result, error throws, offline blocks saving", async () => {
    forced = "empty";
    await expect(getChildren()).resolves.toEqual([]);
    forced = "error";
    await expect(getChildren()).rejects.toMatchObject({ code: "server" });
    forced = "offline";
    as("teacher");
    await expect(saveAttendance("g-8b", "2026-12-14", {})).rejects.toMatchObject({ code: "offline" });
  });
});
