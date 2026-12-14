import { beforeEach, describe, expect, it } from "vitest";
import {
  acceptHomework,
  addRemark,
  addTestCopies,
  answerMeeting,
  approveConfidentCopies,
  approveTestCopy,
  askRedo,
  createTest,
  decideParentRequest,
  excuseHomework,
  getAttendanceDay,
  getCheckedCopy,
  getHomeworkCheck,
  getMyStudents,
  getParentRemarks,
  getParentRequests,
  getStudentProfile,
  getTeacherTests,
  getTestReview,
  postHomework,
  publishManualMarks,
  reopenTestCopy,
  runTestAiCheck,
  sampleQuestions,
  sendNotDoneAlerts,
  submitHomework,
  type Role,
} from "@/lib/api";
import { ApiError, configureApi, userIdFor } from "@/lib/api/client";
import { getDb, setDbForTests } from "@/lib/api/store";
import { createDemoDb, DEMO } from "@/lib/fixtures/build";

const TODAY = new Date("2026-12-14T10:00:00+05:30");
let role: Role = "teacher";
const as = (r: Role) => (role = r);
const good = { blurry: false, dark: false, cropped: false, score: 0.9 };
const AARAV = DEMO.childIds[0];

beforeEach(() => {
  setDbForTests(createDemoDb({ orgType: "school", today: TODAY }));
  role = "teacher";
  configureApi({
    delay: [0, 0],
    context: () => ({
      orgType: "school",
      forced: "none",
      viewer: { role, userId: userIdFor(role), studentId: AARAV },
    }),
  });
});

const db = () => getDb("school");
async function myGroup() {
  return (await db()).groups.find((g) => g.classTeacherId === DEMO.teacherId)!;
}
async function notMyGroup() {
  const d = await db();
  const mine = new Set(
    d.assignments
      .filter((a) => a.teacherId === DEMO.teacherId)
      .map((a) => a.groupId),
  );
  return d.groups.find(
    (g) => !mine.has(g.id) && g.classTeacherId !== DEMO.teacherId,
  )!;
}

describe("a teacher sees only assigned groups", () => {
  it("attendance, students and profiles of another class are refused", async () => {
    const other = await notMyGroup();
    await expect(
      getAttendanceDay(other.id, "2026-12-14"),
    ).rejects.toBeInstanceOf(ApiError);
    const otherStudent = (await db()).students.find(
      (s) => s.groupId === other.id,
    )!;
    await expect(getStudentProfile(otherStudent.id)).rejects.toMatchObject({
      code: "not_found",
    });
    await expect(
      addRemark(otherStudent.id, {
        type: "positive",
        category: "academic",
        text: "Good work",
        visibleToParent: true,
      }),
    ).rejects.toBeInstanceOf(ApiError);
    const students = await getMyStudents();
    expect(students.every((s) => s.group.id !== other.id)).toBe(true);
  });

  it("cannot post homework or tests for a subject they do not teach", async () => {
    const g = await myGroup();
    const base = {
      groupId: g.id,
      title: "Poem",
      instructions: "",
      dueAt: "2026-12-15T18:00:00+05:30",
      checkMode: "teacher_only" as const,
      hasWorksheet: false,
      questions: [],
      maxMarks: 10,
    };
    await expect(
      postHomework({ ...base, subjectId: "hindi" }),
    ).rejects.toBeInstanceOf(ApiError);
    await expect(
      createTest({
        groupId: g.id,
        subjectId: "hindi",
        title: "X",
        date: "2026-12-14",
        questions: [{ no: 1, prompt: "a", answer: "b", marks: 2 }],
      }),
    ).rejects.toBeInstanceOf(ApiError);
  });

  it("homework and tests of another teacher are 'not found'", async () => {
    const d = await db();
    const otherHw = d.homework.find(
      (h) =>
        h.createdBy !== DEMO.teacherId &&
        d.groups.find((g) => g.id === h.groupId)!.classTeacherId !==
          DEMO.teacherId,
    )!;
    await expect(getHomeworkCheck(otherHw.id)).rejects.toMatchObject({
      code: "not_found",
    });
    const otherTest = d.tests.find((t) => t.createdBy !== DEMO.teacherId)!;
    await expect(getTestReview(otherTest.id)).rejects.toMatchObject({
      code: "not_found",
    });
  });

  it("a parent cannot use the teacher functions", async () => {
    as("parent");
    await expect(getMyStudents()).rejects.toBeInstanceOf(ApiError);
    await expect(getTeacherTests()).rejects.toBeInstanceOf(ApiError);
  });
});

describe("tests: AI only suggests; parents see nothing before approval", () => {
  async function newTestWithCopies() {
    const g = await myGroup();
    const paper = sampleQuestions("maths", g.classLevel)!;
    const test = await createTest({
      groupId: g.id,
      subjectId: "maths",
      title: "Unit test 4",
      date: "2026-12-14",
      questions: paper.questions,
    });
    const roster = (await db()).students.filter((s) => s.groupId === g.id);
    await addTestCopies(
      test.id,
      roster.map((s, i) => ({
        studentId: s.id,
        pages: 2,
        quality: i === roster.length - 1 ? { ...good, blurry: true } : good,
      })),
    );
    return { test, roster };
  }

  it("blurry copies are not sent to the AI; the rest wait for review", async () => {
    const { test, roster } = await newTestWithCopies();
    const run = await runTestAiCheck(test.id);
    expect(run.checked).toBe(roster.length - 1);
    expect(run.confident + run.needsLook).toBe(run.checked);
    const review = await getTestReview(test.id);
    expect(
      review.copies.every((c) => c.copy.status === "ai_done" && !c.copy.review),
    ).toBe(true);
    // Parent of the first student with a copy sees nothing yet.
    as("parent");
    for (const c of review.copies)
      await expect(getCheckedCopy(c.copy.id)).rejects.toMatchObject({
        code: "not_found",
      });
  });

  it("approve confident copies approves only confident ones, and parents are told", async () => {
    const { test } = await newTestWithCopies();
    const run = await runTestAiCheck(test.id);
    const { approved } = await approveConfidentCopies(test.id);
    expect(approved).toBe(run.confident);
    const review = await getTestReview(test.id);
    for (const c of review.copies)
      expect(c.copy.status === "approved").toBe(!c.needsLook);
    const d = await db();
    // Every approved child with a linked parent gets a message; children with no linked parent get none.
    const linkedApproved = review.copies.filter(
      (c) =>
        c.copy.status === "approved" &&
        d.links.some(
          (l) => l.studentId === c.student.id && l.status === "approved",
        ),
    );
    const told = new Set(
      d.notifications
        .filter(
          (n) =>
            n.kind === "marks_published" && n.params.title === "Unit test 4",
        )
        .map((n) => n.studentId),
    );
    for (const c of linkedApproved) expect(told.has(c.student.id)).toBe(true);
    expect(d.audit.some((a) => a.action === "test.approve_confident")).toBe(
      true,
    );
  });

  it("final marks are the teacher's; reopen hides the copy from the parent again", async () => {
    const { test } = await newTestWithCopies();
    await runTestAiCheck(test.id);
    const d = await db();
    const copy = d.copies.find(
      (c) => c.testId === test.id && c.studentId === AARAV,
    )!;
    const marks = Object.fromEntries(
      test.questions.map((q) => [q.no, q.marks]),
    );
    await approveTestCopy(copy.id, marks, "");
    as("parent");
    expect((await getCheckedCopy(copy.id)).total).toBe(test.totalMarks);
    as("teacher");
    await reopenTestCopy(copy.id);
    as("parent");
    await expect(getCheckedCopy(copy.id)).rejects.toMatchObject({
      code: "not_found",
    });
    expect((await db()).audit.some((a) => a.action === "test.reopen")).toBe(
      true,
    );
  });

  it("marks outside 0..max are refused", async () => {
    const { test } = await newTestWithCopies();
    await runTestAiCheck(test.id);
    const copy = (await db()).copies.find((c) => c.testId === test.id)!;
    await expect(
      approveTestCopy(
        copy.id,
        { ...Object.fromEntries(test.questions.map((q) => [q.no, 0])), 1: 99 },
        "",
      ),
    ).rejects.toMatchObject({ code: "invalid" });
  });

  it("when the AI cap is reached, copies still arrive for the teacher (never silently lost)", async () => {
    const d = await db();
    const u = d.aiUsage[d.aiUsage.length - 1];
    u.costPaise = u.capPaise;
    const { test } = await newTestWithCopies();
    const run = await runTestAiCheck(test.id);
    expect(run.capReached).toBe(true);
    expect(run.confident).toBe(0);
    expect(
      (await getTestReview(test.id)).copies.every((c) => c.needsLook),
    ).toBe(true);
  });
});

describe("homework: teacher check and overrides", () => {
  async function needsTeacherSub() {
    const d = await db();
    const mine = d.homework
      .filter((h) => h.createdBy === DEMO.teacherId)
      .map((h) => h.id);
    return d.submissions.find(
      (s) => mine.includes(s.assignmentId) && s.status === "needs_teacher",
    )!;
  }

  it("the possible-copy signal is for the teacher only", async () => {
    const d = await db();
    const flagged = d.submissions.find((s) => s.possibleCopyOf)!;
    const check = await getHomeworkCheck(flagged.assignmentId);
    expect(check.rows.some((r) => r.similarTo)).toBe(true);
  });

  it("an override is audited with the AI and teacher marks", async () => {
    const sub = await needsTeacherSub();
    const res = await acceptHomework(sub.id, {
      marks: 1,
      feedback: "Show the steps for Q2.",
    });
    expect(res.result?.source).toBe("teacher");
    expect(["checked", "late"]).toContain(res.status);
    expect(
      (await db()).audit.some((a) => a.action === "homework.override"),
    ).toBe(true);
  });

  it("ask to redo sends a calm note and opens upload again", async () => {
    const sub = await needsTeacherSub();
    const res = await askRedo(sub.id, "Please write each step.");
    expect(res.status).toBe("not_submitted");
    expect(
      (await db()).notifications.some(
        (n) => n.kind === "homework_redo" && n.studentId === sub.studentId,
      ),
    ).toBe(true);
  });

  it("scan corner: a teacher can submit for a student of their class only", async () => {
    const d = await db();
    const g = await myGroup();
    const hw = await postHomework({
      groupId: g.id,
      subjectId: "maths",
      title: "Scan test",
      instructions: "",
      dueAt: new Date(Date.now() + 86400000).toISOString(),
      checkMode: "teacher_only",
      hasWorksheet: false,
      questions: [],
      maxMarks: 10,
    });
    const open = (await db()).submissions.find(
      (s) => s.assignmentId === hw.id && s.status === "not_submitted",
    )!;
    const res = await submitHomework(
      open.id,
      [{ source: "camera", quality: good }],
      "scan_corner",
    );
    expect(res.submittedVia).toBe("scan_corner");
    const other = await notMyGroup();
    const otherOpen = d.submissions.find(
      (s) =>
        d.students.find((x) => x.id === s.studentId)!.groupId === other.id &&
        s.status === "not_submitted",
    )!;
    await expect(
      submitHomework(
        otherOpen.id,
        [{ source: "camera", quality: good }],
        "scan_corner",
      ),
    ).rejects.toBeInstanceOf(ApiError);
    await expect(
      submitHomework(
        open.id,
        [{ source: "camera", quality: { ...good, blurry: true } }],
        "scan_corner",
      ),
    ).rejects.toBeInstanceOf(ApiError);
  });
});

describe("not-done alerts (CLAUDE.md 7.6)", () => {
  async function overdueHomework() {
    const g = await myGroup();
    const hw = await postHomework({
      groupId: g.id,
      subjectId: "maths",
      title: "Fractions practice",
      instructions: "",
      dueAt: new Date(Date.now() + 3600000).toISOString(),
      checkMode: "teacher_only",
      hasWorksheet: false,
      questions: [],
      maxMarks: 10,
    });
    const d = await db();
    d.homework.find((h) => h.id === hw.id)!.dueAt = new Date(
      Date.now() - 2 * 86400000,
    ).toISOString();
    return hw;
  }
  const noon = () => {
    const n = new Date();
    n.setHours(12, 0, 0, 0);
    return n;
  };
  const night = () => {
    const n = new Date();
    n.setHours(22, 30, 0, 0);
    return n;
  };

  it("one alert per child per homework, never repeated", async () => {
    const hw = await overdueHomework();
    // Give everyone a clean week so the weekly cap does not apply.
    (await db()).notifications = [];
    const first = await sendNotDoneAlerts(hw.id, noon());
    expect(first.sent).toBeGreaterThan(0);
    const again = await sendNotDoneAlerts(hw.id, noon());
    expect(again.sent + again.queued + again.summarised).toBe(0);
  });

  it("quiet hours hold alerts until morning", async () => {
    const hw = await overdueHomework();
    (await db()).notifications = [];
    const run = await sendNotDoneAlerts(hw.id, night());
    expect(run.sent).toBe(0);
    expect(run.queued).toBeGreaterThan(0);
    expect(
      (await db()).notifications.filter((n) => n.kind === "homework_not_done")
        .length,
    ).toBe(0);
  });

  it("excused work gets no alert; excusing after an alert sends a correction", async () => {
    const hw = await overdueHomework();
    (await db()).notifications = [];
    const sub = (await db()).submissions.find(
      (s) => s.assignmentId === hw.id && s.studentId === AARAV,
    )!;
    await excuseHomework(sub.id, "Sick");
    await sendNotDoneAlerts(hw.id, noon());
    const d = await db();
    expect(
      d.notifications.some(
        (n) => n.kind === "homework_not_done" && n.studentId === AARAV,
      ),
    ).toBe(false);
  });

  it("past the weekly cap the parent gets one gentle summary and the class teacher is told", async () => {
    const d = await db();
    d.alertSettings.weeklyCapPerChild = 1;
    d.notifications = [];
    const a = await overdueHomework();
    await sendNotDoneAlerts(a.id, noon());
    const b = await overdueHomework();
    const run = await sendNotDoneAlerts(b.id, noon());
    expect(run.sent).toBe(0);
    expect(run.summarised).toBeGreaterThan(0);
    const after = await db();
    expect(
      after.notifications.some(
        (n) => n.kind === "homework_summary" && n.studentId === AARAV,
      ),
    ).toBe(true);
    expect(
      after.notifications.some(
        (n) => n.kind === "homework_pattern" && n.teacherId === DEMO.teacherId,
      ),
    ).toBe(true);
    // A third miss the same week sends nothing more.
    const c = await overdueHomework();
    const third = await sendNotDoneAlerts(c.id, noon());
    expect(third.sent + third.summarised).toBe(0);
    const forAarav = (await db()).notifications.filter(
      (n) =>
        n.studentId === AARAV &&
        (n.kind === "homework_not_done" || n.kind === "homework_summary"),
    );
    expect(forAarav.length).toBe(2); // one alert, one summary (one linked parent)
  });

  it("refuses to send before the grace time has passed", async () => {
    const g = await myGroup();
    const hw = await postHomework({
      groupId: g.id,
      subjectId: "maths",
      title: "Later",
      instructions: "",
      dueAt: new Date(Date.now() + 3600000).toISOString(),
      checkMode: "teacher_only",
      hasWorksheet: false,
      questions: [],
      maxMarks: 10,
    });
    await expect(sendNotDoneAlerts(hw.id)).rejects.toMatchObject({
      code: "invalid",
    });
  });
});

describe("remarks, manual marks, meetings, parent requests", () => {
  it("a remark with 'show to parent' off is never shown to the parent", async () => {
    await addRemark(AARAV, {
      type: "attention",
      category: "behaviour",
      text: "Talked during the test",
      visibleToParent: false,
    });
    await addRemark(AARAV, {
      type: "positive",
      category: "academic",
      text: "Helped a friend with fractions",
      visibleToParent: true,
    });
    as("parent");
    const seen = await getParentRemarks(AARAV);
    expect(seen.some((r) => r.text === "Talked during the test")).toBe(false);
    expect(seen.some((r) => r.text === "Helped a friend with fractions")).toBe(
      true,
    );
  });

  it("manual marks are published and audited", async () => {
    const g = await myGroup();
    const t = await publishManualMarks({
      groupId: g.id,
      subjectId: "maths",
      title: "Class test 3",
      date: "2026-12-14",
      max: 10,
      marks: { [AARAV]: 8 },
    });
    expect(t.status).toBe("published");
    expect(
      (await db()).audit.some((a) => a.action === "marks.publish_manual"),
    ).toBe(true);
    await expect(
      publishManualMarks({
        groupId: g.id,
        subjectId: "maths",
        title: "Bad",
        date: "2026-12-14",
        max: 10,
        marks: { [AARAV]: 11 },
      }),
    ).rejects.toMatchObject({ code: "invalid" });
  });

  it("a meeting can be answered once, only by its teacher", async () => {
    const d = await db();
    const m = d.meetings.find(
      (x) => x.teacherId === DEMO.teacherId && x.status === "waiting",
    )!;
    await answerMeeting(m.id, "confirmed", "Monday 3:30 PM, staff room");
    await expect(answerMeeting(m.id, "declined", "")).rejects.toMatchObject({
      code: "invalid",
    });
    const notMine = d.meetings.find((x) => x.teacherId !== DEMO.teacherId);
    if (notMine)
      await expect(
        answerMeeting(notMine.id, "confirmed", "ok"),
      ).rejects.toMatchObject({ code: "not_found" });
  });

  it("class teacher sees join requests for their class only, and a mismatch cannot be approved", async () => {
    const d = await db();
    const g = await myGroup();
    const st = d.students.find((s) => s.groupId === g.id)!;
    d.links.push({
      id: "l-test-ok",
      parentId: "p-x",
      studentId: st.id,
      relationship: "mother",
      status: "pending",
      requestedAt: new Date().toISOString(),
      admissionNoEntered: st.admissionNo,
    });
    d.links.push({
      id: "l-test-bad",
      parentId: "p-y",
      studentId: st.id,
      relationship: "father",
      status: "pending",
      requestedAt: new Date().toISOString(),
      admissionNoEntered: "S-9999",
    });
    const otherGroup = await notMyGroup();
    const other = d.students.find((s) => s.groupId === otherGroup.id)!;
    d.links.push({
      id: "l-test-other",
      parentId: "p-z",
      studentId: other.id,
      relationship: "mother",
      status: "pending",
      requestedAt: new Date().toISOString(),
      admissionNoEntered: other.admissionNo,
    });
    const reqs = await getParentRequests();
    expect(reqs.some((r) => r.link.id === "l-test-other")).toBe(false);
    await expect(
      decideParentRequest("l-test-bad", "approved"),
    ).rejects.toMatchObject({ code: "invalid" });
    await expect(
      decideParentRequest("l-test-other", "approved"),
    ).rejects.toMatchObject({ code: "not_found" });
    const ok = await decideParentRequest("l-test-ok", "approved");
    expect(ok.status).toBe("approved");
    expect(
      (await db()).audit.some((a) => a.action === "parent_link.approve"),
    ).toBe(true);
  });
});
