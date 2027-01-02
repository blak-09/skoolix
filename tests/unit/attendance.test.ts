import { afterEach, vi, beforeEach, describe, expect, it } from "vitest";
import { configureApi, getAttendanceDay, getNotifications, getParentHome, saveAttendance, type AttendanceStatus, type Role } from "@/lib/api";
import { ApiError, userIdFor } from "@/lib/api/client";
import { getDb, setDbForTests } from "@/lib/api/store";
import { createDemoDb, DEMO } from "@/lib/fixtures/build";

// Subject-wise attendance (a period) next to the class register (the whole day).
const TODAY = "2026-12-14";
let role: Role = "teacher";
const AARAV = DEMO.childIds[0];

afterEach(() => { vi.useRealTimers(); });

beforeEach(() => {
  // Parent home reads the current month. Keep it aligned with the fixture.
  vi.useFakeTimers({toFake:["Date"]});
  vi.setSystemTime(new Date("2026-12-14T10:00:00+05:30"));
  setDbForTests(createDemoDb({ orgType: "school", today: new Date("2026-12-14T10:00:00+05:30") }));
  role = "teacher";
  configureApi({
    delay: [0, 0],
    context: () => ({ orgType: "school", forced: "none", viewer: { role, userId: userIdFor(role), studentId: AARAV } }),
  });
});

async function marksFor(groupId: string, absent: string[] = [], subject: Parameters<typeof getAttendanceDay>[2] = null) {
  const day = await getAttendanceDay(groupId, TODAY, subject);
  return Object.fromEntries(day.rows.map((r) => [r.student.id, (absent.includes(r.student.id) ? "absent" : "present") as AttendanceStatus]));
}
const alertsFor = async (kind: string) => {
  role = "parent";
  const n = (await getNotifications()).filter((x) => x.kind === kind && x.studentId === AARAV && x.params.date === TODAY);
  role = "teacher";
  return n;
};

describe("attendance periods", () => {
  it("the class teacher gets the register plus their own subject; nothing else", async () => {
    const day = await getAttendanceDay("g-8b", TODAY);
    expect(day.options).toEqual([null, "maths"]);
    await expect(getAttendanceDay("g-8b", TODAY, "science")).rejects.toBeInstanceOf(ApiError);
    // In 8 A Meena teaches maths but is not the class teacher: no register.
    expect((await getAttendanceDay("g-8a", TODAY, "maths")).options).toEqual(["maths"]);
    await expect(saveAttendance("g-8a", TODAY, await marksFor("g-8b"), null)).rejects.toBeInstanceOf(ApiError);
  });

  it("covers classes 11 and 12 with their own subjects", async () => {
    const db = await getDb("school");
    for (const id of ["g-11a", "g-12a"]) {
      const subs = db.assignments.filter((a) => a.groupId === id).map((a) => a.subjectId).sort();
      expect(subs).toEqual(["biology", "chemistry", "english", "maths", "physics"]);
    }
    const day = await getAttendanceDay("g-12a", TODAY, "maths");
    expect(day.rows).toHaveLength(8);
    const res = await saveAttendance("g-12a", TODAY, await marksFor("g-12a", [day.rows[0].student.id], "maths"), "maths");
    expect(res.absent).toBe(1);
  });

  it("a subject period is saved apart from the register and does not change the day's count", async () => {
    await saveAttendance("g-8b", TODAY, await marksFor("g-8b"));
    await saveAttendance("g-8b", TODAY, await marksFor("g-8b", [AARAV], "maths"), "maths");
    const reg = await getAttendanceDay("g-8b", TODAY);
    const maths = await getAttendanceDay("g-8b", TODAY, "maths");
    expect(reg.rows.find((r) => r.student.id === AARAV)!.status).toBe("present");
    expect(maths.rows.find((r) => r.student.id === AARAV)).toMatchObject({ status: "absent", register: "present" });
    role = "parent";
    const home = (await getParentHome(AARAV))!;
    expect(home.attendance.absent).toBe((await getDb("school")).attendance.filter((a) => a.studentId === AARAV && a.date.startsWith("2026-12") && !a.subjectId && a.status === "absent").length);
  });

  it("present at school but missing a class: one calm alert, never repeated on re-save", async () => {
    await saveAttendance("g-8b", TODAY, await marksFor("g-8b"));
    const marks = await marksFor("g-8b", [AARAV], "maths");
    expect((await saveAttendance("g-8b", TODAY, marks, "maths")).parentsAlerted).toBe(1);
    expect((await saveAttendance("g-8b", TODAY, marks, "maths")).parentsAlerted).toBe(0);
    const n = await alertsFor("absent_subject");
    expect(n).toHaveLength(1);
    expect(n[0].params).toMatchObject({ date: TODAY, subject: "maths" });
  });

  it("absent for the whole day: no second alert for the period", async () => {
    await saveAttendance("g-8b", TODAY, await marksFor("g-8b", [AARAV]));
    expect(await alertsFor("absent")).toHaveLength(1);
    await saveAttendance("g-8b", TODAY, await marksFor("g-8b", [AARAV], "maths"), "maths");
    expect(await alertsFor("absent_subject")).toHaveLength(0);
  });

  it("re-saving the register does not alert the parent again", async () => {
    const marks = await marksFor("g-8b", [AARAV]);
    await saveAttendance("g-8b", TODAY, marks);
    await saveAttendance("g-8b", TODAY, marks);
    expect(await alertsFor("absent")).toHaveLength(1);
  });

  it("is audited with the subject", async () => {
    await saveAttendance("g-8b", TODAY, await marksFor("g-8b", [], "maths"), "maths");
    const db = await getDb("school");
    expect(db.audit.find((a) => a.action === "attendance.save")?.target).toMatch(/8 B · maths/);
  });

  it("rejects a future date and marks for children outside the class", async () => {
    await expect(getAttendanceDay("g-8b", "2099-01-01")).rejects.toBeInstanceOf(ApiError);
    await expect(saveAttendance("g-8b", TODAY, { "s-not-here": "present" })).rejects.toBeInstanceOf(ApiError);
  });
});
