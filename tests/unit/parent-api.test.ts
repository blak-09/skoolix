import { beforeEach, describe, expect, it } from "vitest";
import {
  completeJoin,
  createDataRequest,
  getAttendanceMonth,
  getCheckedCopy,
  getJoinStatus,
  getParentHomework,
  getParentMarks,
  getParentMeetings,
  getParentRemarks,
  requestMeeting,
  sendLeaveNote,
  startJoin,
  submitHomework,
  updateAlertChannels,
  verifySignIn,
  type Role,
} from "@/lib/api";
import { ApiError, userIdFor } from "@/lib/api/client";
import { getDb, setDbForTests } from "@/lib/api/store";
import { createDemoDb, DEMO } from "@/lib/fixtures/build";
import { PRIVACY_NOTICE_VERSION } from "@/lib/fixtures/ids";

const TODAY = new Date("2026-12-14T10:00:00+05:30");
let role: Role = "parent";
const as = (r: Role) => (role = r);
const good = { blurry: false, dark: false, cropped: false, score: 0.9 };
const AARAV = DEMO.childIds[0];

beforeEach(() => {
  setDbForTests(createDemoDb({ orgType: "school", today: TODAY }));
  role = "parent";
  configureApiForTests();
});

async function configureApiForTests() {
  const { configureApi } = await import("@/lib/api");
  configureApi({ delay: [0, 0], context: () => ({ orgType: "school", forced: "none", viewer: { role, userId: userIdFor(role), studentId: AARAV } }) });
}

async function otherChild() {
  const db = await getDb("school");
  return db.students.find((s) => !DEMO.childIds.includes(s.id as never))!;
}

describe("parent sees only their own approved child", () => {
  it("marks, homework, remarks and attendance of another child are refused", async () => {
    const other = await otherChild();
    for (const fn of [getParentMarks, getParentHomework, getParentRemarks, getParentMeetings]) {
      await expect(fn(other.id)).rejects.toBeInstanceOf(ApiError);
    }
    await expect(getAttendanceMonth(other.id, "2026-12")).rejects.toBeInstanceOf(ApiError);
  });

  it("a pending link sees nothing", async () => {
    const db = await getDb("school");
    db.links.find((l) => l.studentId === AARAV && l.parentId === DEMO.parentId)!.status = "pending";
    await expect(getParentMarks(AARAV)).rejects.toBeInstanceOf(ApiError);
  });

  it("a teacher cannot use the parent functions", async () => {
    as("teacher");
    await expect(getParentMarks(AARAV)).rejects.toBeInstanceOf(ApiError);
  });
});

describe("test marks reach parents only after teacher approval", () => {
  it("lists only published tests", async () => {
    const db = await getDb("school");
    const { rows } = await getParentMarks(AARAV);
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(db.copies.find((c) => c.id === r.copyId)!.review).toBeTruthy();
  });

  it("an unapproved copy is 'not found', even for the child's own parent", async () => {
    const db = await getDb("school");
    const unapproved = db.copies.find((c) => c.studentId === AARAV && !c.review);
    expect(unapproved).toBeTruthy();
    await expect(getCheckedCopy(unapproved!.id)).rejects.toMatchObject({ code: "not_found" });
  });

  it("the checked copy shows the teacher's final marks, not the AI's", async () => {
    const db = await getDb("school");
    const copy = db.copies.find((c) => c.studentId === AARAV && c.review)!;
    const q = copy.ai.questions[0];
    copy.review!.marks[q.qNo] = q.max === q.marks ? 0 : q.max; // teacher changed it
    const view = await getCheckedCopy(copy.id);
    expect(view.questions[0].final).toBe(copy.review!.marks[q.qNo]);
    expect(view.changedByTeacher).toBeGreaterThanOrEqual(1);
  });

  it("another family's approved copy is 'not found'", async () => {
    const other = await otherChild();
    const db = await getDb("school");
    const copy = db.copies.find((c) => c.studentId === other.id && c.review)!;
    await expect(getCheckedCopy(copy.id)).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("homework upload", () => {
  async function openItem() {
    const items = await getParentHomework(AARAV);
    return items.find((i) => i.canUpload)!;
  }

  it("a blurry or dark photo is refused and nothing is checked", async () => {
    const item = await openItem();
    const db = await getDb("school");
    const before = db.aiUsage.at(-1)!.checks;
    await expect(submitHomework(item.submission.id, [{ source: "camera", quality: { ...good, blurry: true } }])).rejects.toMatchObject({ code: "invalid" });
    await expect(submitHomework(item.submission.id, [{ source: "camera", quality: { ...good, dark: true } }])).rejects.toMatchObject({ code: "invalid" });
    expect(db.aiUsage.at(-1)!.checks).toBe(before);
    expect(db.submissions.find((s) => s.id === item.submission.id)!.status).toBe("not_submitted");
  });

  it("a good photo is checked; the cost is logged; the result is checked or with the teacher", async () => {
    const item = await openItem();
    const db = await getDb("school");
    const before = db.aiUsage.at(-1)!;
    const [checks, cost] = [before.checks, before.costPaise];
    const sub = await submitHomework(item.submission.id, [{ source: "sample", quality: good }, { source: "sample", quality: good }]);
    expect(["checked", "late", "needs_teacher"]).toContain(sub.status);
    expect(sub.pages).toHaveLength(2);
    expect(db.aiUsage.at(-1)!.checks).toBe(checks + 1);
    expect(db.aiUsage.at(-1)!.costPaise).toBeGreaterThan(cost);
    if (sub.status === "needs_teacher") expect(sub.ai).toBeUndefined();
    else expect(sub.result?.marks).toBeTypeOf("number");
  });

  it("cannot submit twice", async () => {
    const item = await openItem();
    await submitHomework(item.submission.id, [{ source: "sample", quality: good }]);
    await expect(submitHomework(item.submission.id, [{ source: "sample", quality: good }])).rejects.toMatchObject({ code: "invalid" });
  });

  it("when the monthly AI cap is reached, it goes to the teacher instead of failing", async () => {
    const db = await getDb("school");
    const u = db.aiUsage.at(-1)!;
    u.costPaise = u.capPaise;
    const item = await openItem();
    const sub = await submitHomework(item.submission.id, [{ source: "sample", quality: good }]);
    expect(sub.status).toBe("needs_teacher");
    expect(db.submissions.find((s) => s.id === item.submission.id)!.ai?.flagReason).toBe("cap_reached");
  });

  it("AI output of a copy waiting for the teacher is never sent to the parent", async () => {
    const items = await getParentHomework(AARAV);
    const waiting = items.filter((i) => i.submission.status === "needs_teacher");
    expect(waiting.length).toBeGreaterThan(0);
    for (const w of waiting) expect(w.submission.ai).toBeUndefined();
  });
});

describe("daily layer and settings", () => {
  it("a leave note reaches the class teacher and is audited", async () => {
    await sendLeaveNote(AARAV, "2026-12-16", "2026-12-17", "Family function in Jaipur");
    const db = await getDb("school");
    expect(db.notifications.some((n) => n.teacherId && n.kind === "leave_note")).toBe(true);
    expect(db.audit[0].action).toBe("leave_note.send");
  });

  it("a leave note with the dates the wrong way round is refused", async () => {
    await expect(sendLeaveNote(AARAV, "2026-12-17", "2026-12-16", "Unwell")).rejects.toMatchObject({ code: "invalid" });
  });

  it("only the child's own teachers can be asked for a meeting", async () => {
    const { teachers } = await getParentMeetings(AARAV);
    await requestMeeting(AARAV, teachers[0].id, "Maths practice at home", "Saturday morning");
    const db = await getDb("school");
    const stranger = db.teachers.find((t) => !teachers.some((x) => x.id === t.id))!;
    await expect(requestMeeting(AARAV, stranger.id, "Hello", "Any time")).rejects.toMatchObject({ code: "forbidden" });
  });

  it("in-app alerts cannot be switched off; WhatsApp changes record consent", async () => {
    const out = await updateAlertChannels({ inApp: false, whatsapp: false, sms: true, email: false });
    expect(out.inApp).toBe(true);
    const db = await getDb("school");
    expect(db.consents.at(-1)).toMatchObject({ scope: "whatsapp_alerts", accepted: false });
  });

  it("withdrawing consent is recorded and audited, once", async () => {
    const a = await createDataRequest("withdraw_consent");
    const b = await createDataRequest("withdraw_consent");
    expect(a.id).toBe(b.id);
    const db = await getDb("school");
    expect(db.consents.at(-1)).toMatchObject({ scope: "privacy_notice", accepted: false });
    expect(db.audit.some((x) => x.action === "consent.withdraw")).toBe(true);
  });
});

describe("join and sign-in", () => {
  const base = { code: "", admissionNo: "S-1001", phone: "98765 43210", name: "Ravi Kumar", relationship: "father" as const, noticeVersion: PRIVACY_NOTICE_VERSION, consent: true };

  it("joining without consent fails", async () => {
    const db = await getDb("school");
    await expect(completeJoin({ ...base, code: db.org.joinCode, consent: false })).rejects.toMatchObject({ code: "invalid" });
    await expect(completeJoin({ ...base, code: db.org.joinCode, noticeVersion: "old" })).rejects.toMatchObject({ code: "invalid" });
  });

  it("a wrong school code is refused", async () => {
    await expect(startJoin("WRONG-1", "S-1001", "98765 43210")).rejects.toMatchObject({ code: "not_found" });
  });

  it("a request is pending, records consent with the notice version, and is audited", async () => {
    const db = await getDb("school");
    const { linkId } = await completeJoin({ ...base, code: db.org.joinCode });
    expect((await getJoinStatus(linkId)).status).toBe("pending");
    const link = db.links.find((l) => l.id === linkId)!;
    expect(db.consents.some((c) => c.parentId === link.parentId && c.noticeVersion === PRIVACY_NOTICE_VERSION && c.accepted)).toBe(true);
    expect(db.audit.some((a) => a.action === "parent_link.request")).toBe(true);
  });

  it("an unknown admission number is still accepted quietly (no hint whether a child exists)", async () => {
    const db = await getDb("school");
    const { linkId } = await completeJoin({ ...base, code: db.org.joinCode, admissionNo: "NOPE-1" });
    expect(db.links.find((l) => l.id === linkId)!.studentId).toBe("");
  });

  it("sign-in: wrong OTP, unknown number and pending parent give different, safe answers", async () => {
    await expect(verifySignIn("98111 22233", "000000")).rejects.toMatchObject({ code: "invalid" });
    await expect(verifySignIn("91234 56789", "123456")).rejects.toMatchObject({ code: "not_found" });
    expect((await verifySignIn("98111 22233", "123456")).role).toBe("parent");
    expect((await verifySignIn("98100 12345", "123456")).role).toBe("teacher");
  });
});
