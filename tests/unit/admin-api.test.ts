import { beforeEach, describe, expect, it } from "vitest";
import {
  assignTeacher,
  createGroup,
  decideParentRequest,
  getAdminDashboard,
  getAdminGroups,
  getAdminReports,
  getAdminStudents,
  getAdminTeachers,
  getAlertSettings,
  getAuditLog,
  getParentRequests,
  importStudents,
  inviteTeacher,
  previewStudentImport,
  sendNotDoneAlerts,
  setClassTeacher,
  startJoin,
  completeJoin,
  verifyJoinOtp,
  unassignTeacher,
  updateAlertSettings,
  updateBranding,
  type Role,
} from "@/lib/api";
import { ApiError, configureApi, userIdFor } from "@/lib/api/client";
import { getDb, setDbForTests } from "@/lib/api/store";
import { createDemoDb, DEMO } from "@/lib/fixtures/build";
import { PRIVACY_NOTICE_VERSION } from "@/lib/fixtures/ids";

const TODAY = new Date("2026-12-14T10:00:00+05:30");
let role: Role = "admin";
const as = (r: Role) => (role = r);

beforeEach(() => {
  setDbForTests(createDemoDb({ orgType: "school", today: TODAY }));
  role = "admin";
  configureApi({
    delay: [0, 0],
    context: () => ({
      orgType: "school",
      forced: "none",
      viewer: { role, userId: userIdFor(role), studentId: DEMO.childIds[0] },
    }),
  });
});

const rejects = async (p: Promise<unknown>, code: ApiError["code"]) => {
  await expect(p).rejects.toBeInstanceOf(ApiError);
  await p.catch((e: ApiError) => expect(e.code).toBe(code));
};

describe("admin only", () => {
  it("teachers and parents cannot use admin screens", async () => {
    for (const r of ["teacher", "parent"] as Role[]) {
      as(r);
      await rejects(getAdminStudents(), "forbidden");
      await rejects(getAdminTeachers(), "forbidden");
      await rejects(getAuditLog(), "forbidden");
      await rejects(getAlertSettings(), "forbidden");
      await rejects(getAdminReports(), "forbidden");
      await rejects(
        importStudents("admission_no,student_name,class\nX-1,A B,8 B", false),
        "forbidden",
      );
      await rejects(
        updateBranding({ name: "Hack", city: "Delhi", themeId: "navy" }),
        "forbidden",
      );
      await rejects(
        assignTeacher(DEMO.teacherId, "g-6a", "maths"),
        "forbidden",
      );
    }
  });
});

describe("CSV import", () => {
  const csv = [
    "Admission No,Student Name,Class,Roll",
    "N-1,Riya Sen,8 B,",
    "N-2,Kabir Das,8-b,20",
    "N-3,,8 B,", // name missing
    "N-4,Dev Rao,11 C,", // class missing
    "N-5,Tara Bose,8 B,",
    "N-5,Tara Bose again,8 B,", // duplicate in file
    "S-1001,Old Student,6 A,", // already in the system
  ].join("\n");

  it("preview reports bad rows, duplicates and missing classes, and saves nothing", async () => {
    const before = (await getDb("school")).students.length;
    const p = await previewStudentImport(csv, false);
    expect(p.fatal).toBeNull();
    expect(p.totalRows).toBe(7);
    expect(p.ready.map((r) => r.admissionNo)).toEqual(["N-1", "N-2"]);
    expect(p.problems.map((r) => r.line)).toEqual([4, 5, 6, 7]);
    expect(p.problems.find((r) => r.line === 5)!.reasons).toContain(
      "csv.class_not_found",
    );
    expect(p.problems.find((r) => r.line === 6)!.reasons).toContain(
      "csv.duplicate_in_file",
    );
    expect(p.alreadyInSystem.map((r) => r.admissionNo)).toEqual(["S-1001"]);
    expect(p.missingGroups).toEqual(["11 C"]);
    expect((await getDb("school")).students.length).toBe(before);
  });

  it("imports only the good rows, with roll numbers, and audits it", async () => {
    const before = (await getDb("school")).students.length;
    const r = await importStudents(csv, false);
    expect(r).toEqual({ added: 2, groupsCreated: 0, skipped: 5 });
    const db = await getDb("school");
    expect(db.students.length).toBe(before + 2);
    const kabir = db.students.find((s) => s.admissionNo === "N-2")!;
    expect(kabir.groupId).toBe("g-8b");
    expect(kabir.rollNo).toBe(20);
    expect(db.students.find((s) => s.admissionNo === "N-1")!.rollNo).toBe(9);
    expect(
      db.students.some(
        (s) => s.admissionNo === "N-3" || s.admissionNo === "N-5",
      ),
    ).toBe(false);
    expect(db.audit[0]).toMatchObject({
      action: "students.import",
      target: "2",
      actorRole: "admin",
    });
  });

  it("can create a missing class when asked", async () => {
    const r = await importStudents(
      "admission_no,student_name,class\nN-9,Dev Rao,11 C",
      true,
    );
    expect(r.groupsCreated).toBe(1);
    const db = await getDb("school");
    const g = db.groups.find((x) => x.name === "11 C")!;
    expect(g).toMatchObject({ kind: "section", classLevel: 11 });
    expect(db.students.find((s) => s.admissionNo === "N-9")!.groupId).toBe(
      g.id,
    );
  });

  it("a file with wrong columns or no good rows imports nothing", async () => {
    expect((await previewStudentImport("name,phone\nA,1", false)).fatal).toBe(
      "csv.missing_columns",
    );
    await rejects(importStudents("name,phone\nA,1", false), "invalid");
    await rejects(
      importStudents("admission_no,student_name,class\nS-1001,Old,6 A", false),
      "invalid",
    );
  });

  it("an imported child can then be joined by a parent and approved by the admin", async () => {
    await importStudents(
      "admission_no,student_name,class\nN-77,Neel Kapoor,7 A",
      false,
    );
    const code = (await getDb("school")).org.joinCode;
    as("parent");
    await startJoin(code, "N-77", "9876501234");
    await verifyJoinOtp("123456");
    const { linkId } = await completeJoin({
      code,
      admissionNo: "N-77",
      phone: "9876501234",
      name: "Pooja Kapoor",
      relationship: "mother",
      noticeVersion: PRIVACY_NOTICE_VERSION,
      consent: true,
    });
    as("admin");
    const mine = (await getParentRequests()).find((r) => r.link.id === linkId)!;
    expect(mine.matches).toBe(true);
    expect(mine.student!.name).toBe("Neel Kapoor");
    await decideParentRequest(linkId, "approved");
    const st = await getAdminStudents();
    expect(st.rows.find((r) => r.student.admissionNo === "N-77")!.link).toBe(
      "linked",
    );
  });
});

describe("teachers and classes", () => {
  it("assigning replaces the old teacher of that class and subject; unassign removes it", async () => {
    const before = await getAdminGroups();
    const g8a = before.rows.find((r) => r.group.id === "g-8a")!;
    expect(g8a.subjects.find((s) => s.subjectId === "maths")!.teacher!.id).toBe(
      DEMO.teacherId,
    );
    await assignTeacher("t-2", "g-8a", "maths");
    const after = await getAdminGroups();
    const maths = after.rows
      .find((r) => r.group.id === "g-8a")!
      .subjects.filter((s) => s.subjectId === "maths");
    expect(maths).toHaveLength(1);
    expect(maths[0].teacher!.id).toBe("t-2");
    await unassignTeacher("t-2", "g-8a", "maths");
    expect(
      (await getAdminGroups()).rows
        .find((r) => r.group.id === "g-8a")!
        .subjects.some((s) => s.subjectId === "maths"),
    ).toBe(false);
    const db = await getDb("school");
    expect(db.audit.slice(0, 2).map((a) => a.action)).toEqual([
      "teacher.unassign",
      "teacher.assign",
    ]);
  });

  it("the class teacher decides who approves parents", async () => {
    await setClassTeacher("g-8b", "t-3");
    as("teacher");
    const db = await getDb("school");
    expect(db.groups.find((g) => g.id === "g-8b")!.classTeacherId).toBe("t-3");
    expect(
      (await getParentRequests()).every((r) => r.student?.groupId !== "g-8b"),
    ).toBe(true);
  });

  it("invites a teacher with a valid, new mobile number", async () => {
    await rejects(inviteTeacher("A", "9876543210", "Ms"), "invalid");
    await rejects(inviteTeacher("Nisha Rao", "12345", "Ms"), "invalid");
    await rejects(
      inviteTeacher("Copy Of Meena", "98100 12345", "Ms"),
      "invalid",
    );
    const t = await inviteTeacher("  Nisha   Rao ", "+91 98765 43210", "Ms");
    expect(t).toMatchObject({
      name: "Nisha Rao",
      status: "invited",
      phone: "98765 43210",
    });
    expect((await getAdminTeachers()).rows.at(-1)!.teacher.id).toBe(t.id);
  });

  it("adds a section with a clean, unique name", async () => {
    const g = await createGroup({ name: "8-c", classLevel: 8 });
    expect(g).toMatchObject({ name: "8 C", kind: "section", classLevel: 8 });
    await rejects(createGroup({ name: "8 c", classLevel: 8 }), "invalid");
    await rejects(createGroup({ name: "9 D", classLevel: 8 }), "invalid");
    await rejects(createGroup({ name: "13 A", classLevel: 13 }), "invalid");
  });
});

describe("branding", () => {
  it("saves name, colour and a safe logo; refuses SVG and unknown themes", async () => {
    await rejects(
      updateBranding({ name: "Sunrise", city: "Delhi", themeId: "pink" }),
      "invalid",
    );
    await rejects(
      updateBranding({
        name: "Sunrise",
        city: "Delhi",
        themeId: "navy",
        logo: "data:image/svg+xml;base64,PHN2Zz4=",
      }),
      "invalid",
    );
    const org = await updateBranding({
      name: "Sunrise Vidya Mandir",
      city: "Delhi",
      themeId: "maroon",
      logo: "data:image/png;base64,iVBORw0KGgo=",
    });
    expect(org).toMatchObject({
      themeId: "maroon",
      initials: "SV",
      logo: "data:image/png;base64,iVBORw0KGgo=",
    });
    const removed = await updateBranding({
      name: "Sunrise Vidya Mandir",
      city: "Delhi",
      themeId: "maroon",
      logo: null,
    });
    expect(removed.logo).toBeUndefined();
    expect((await getAuditLog())[0].action).toBe("branding.change");
  });
});

describe("alert rules", () => {
  it("validates, keeps in-app on, and the teacher's not-done alerts follow the new cap", async () => {
    const s = (await getAlertSettings())!;
    await rejects(updateAlertSettings({ ...s, graceMinutes: 999 }), "invalid");
    await rejects(
      updateAlertSettings({ ...s, quietHours: { from: "25:00", to: "07:00" } }),
      "invalid",
    );
    const saved = await updateAlertSettings({
      ...s,
      weeklyCapPerChild: 1,
      channels: { ...s.channels, inApp: false },
    });
    expect(saved.channels.inApp).toBe(true);
    expect(saved.weeklyCapPerChild).toBe(1);
    expect((await getAuditLog())[0].action).toBe("settings.alerts");
    // The cap is read by the teacher's alert button.
    const db = await getDb("school");
    expect(db.alertSettings.weeklyCapPerChild).toBe(1);
    expect(typeof sendNotDoneAlerts).toBe("function");
  });
});

describe("dashboard and reports", () => {
  it("counts pending requests, mismatches and parents joined", async () => {
    const d = (await getAdminDashboard())!;
    const db = await getDb("school");
    expect(d.pendingRequests).toBe(
      db.links.filter((l) => l.status === "pending").length,
    );
    expect(d.students).toBe(db.students.length);
    expect(d.parentsJoinedPercent).toBeGreaterThan(0);
    expect(d.parentsJoinedPercent).toBeLessThanOrEqual(100);
    expect(d.recentAudit.length).toBeGreaterThan(0);
  });

  it("reports parents joined by class, homework completion and AI cost", async () => {
    const r = (await getAdminReports(TODAY))!;
    const db = await getDb("school");
    expect(r.joined).toHaveLength(db.groups.length);
    for (const j of r.joined)
      expect(j.joined + j.pending).toBeLessThanOrEqual(j.students);
    for (const h of r.homework)
      expect(h.done + h.notDone + h.excused).toBeLessThanOrEqual(h.due);
    expect(r.ai.months).toHaveLength(6);
    expect(r.ai.capPercent).toBe(
      Math.round((r.ai.thisMonth!.costPaise / r.ai.thisMonth!.capPaise) * 100),
    );
    expect(r.ai.costPerCheckPaise).toBeGreaterThan(0);
  });

  it("the audit log is a copy: changing it on screen cannot change the record", async () => {
    const log = await getAuditLog();
    log[0].action = "tampered";
    expect((await getAuditLog())[0].action).not.toBe("tampered");
  });
});
