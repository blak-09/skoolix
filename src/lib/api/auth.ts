/**
 * Sign-in with phone + OTP, and the parent join flow. FAKE in this phase:
 * no SMS is sent and any 6-digit code works except 000000 (used to show the error).
 *
 * BACKEND: Supabase Auth phone OTP through our own domain; rate limits on OTP
 * requests and attempts; the answers never reveal whether a phone number,
 * admission number or child exists (no account enumeration).
 */
import { audit, newId, nowIso } from "./access";
import { ApiError, call, ensure } from "./client";
import { getDb, mutate } from "./store";
import type { ParentLink, Role } from "./types";
import { PRIVACY_NOTICE_VERSION } from "@/lib/fixtures/ids";

/** "+91 98111-22233" → "9811122233". */
export function normalisePhone(raw: string): string {
  return raw.replace(/[\s-]/g, "").replace(/^(\+91|0)/, "");
}
export const isMobile = (raw: string) => /^[6-9]\d{9}$/.test(normalisePhone(raw));
export const maskPhone = (raw: string) => {
  const d = normalisePhone(raw);
  return `${d.slice(0, 2)}••••${d.slice(-4)}`;
};
const otpOk = (otp: string) => /^\d{6}$/.test(otp) && otp !== "000000";

/** Public: send a sign-in OTP. Always says "sent", whether or not the number has an account. */
export function requestOtp(phone: string): Promise<{ sentTo: string }> {
  return call("write", () => {
    ensure(isMobile(phone), "invalid");
    return { sentTo: maskPhone(phone) };
  });
}

/** Public: check the OTP. Only now do we say if the number has no account. */
export function verifySignIn(phone: string, otp: string): Promise<{ role: Role; name: string }> {
  return call("write", async (ctx) => {
    if (!otpOk(otp)) throw new ApiError("invalid", "otp");
    const db = await getDb(ctx.orgType);
    const p = normalisePhone(phone);
    const parent = db.parents.find((x) => normalisePhone(x.phone) === p);
    if (parent && db.links.some((l) => l.parentId === parent.id && l.status === "approved")) return { role: "parent", name: parent.name };
    const teacher = db.teachers.find((x) => normalisePhone(x.phone) === p && x.status === "active");
    if (teacher) return { role: "teacher", name: teacher.name };
    if (parent) throw new ApiError("forbidden", "pending");
    throw new ApiError("not_found", "no_account");
  });
}

/* ---------- Parent join ---------- */

export interface JoinStart {
  orgName: string;
  orgCity: string;
  sentTo: string;
}

/** Public, step 1: school code + admission number + phone. Only the code is checked here. */
export function startJoin(code: string, admissionNo: string, phone: string): Promise<JoinStart> {
  return call("write", async (ctx) => {
    ensure(admissionNo.trim().length >= 1 && admissionNo.length <= 20 && isMobile(phone), "invalid");
    const db = await getDb(ctx.orgType);
    if (code.trim().toUpperCase() !== db.org.joinCode.toUpperCase()) throw new ApiError("not_found", "code");
    return { orgName: db.org.name, orgCity: db.org.city, sentTo: maskPhone(phone) };
  });
}

/** Public, step 2: the OTP for the join. */
export function verifyJoinOtp(otp: string): Promise<void> {
  return call("write", () => {
    if (!otpOk(otp)) throw new ApiError("invalid", "otp");
  });
}

export interface JoinRequest {
  code: string;
  admissionNo: string;
  phone: string;
  name: string;
  relationship: ParentLink["relationship"];
  /** The privacy notice version the parent saw and accepted. */
  noticeVersion: string;
  consent: boolean;
}

/**
 * Public, step 3: consent and send the request. No consent, no request.
 * The link starts as "pending" until the class teacher or admin approves it.
 */
export function completeJoin(req: JoinRequest): Promise<{ linkId: string }> {
  return call("write", async (ctx) => {
    ensure(req.consent === true && req.noticeVersion === PRIVACY_NOTICE_VERSION, "invalid");
    ensure(req.name.trim().length >= 2 && req.name.length <= 80 && isMobile(req.phone), "invalid");
    const db0 = await getDb(ctx.orgType);
    if (req.code.trim().toUpperCase() !== db0.org.joinCode.toUpperCase()) throw new ApiError("not_found", "code");
    return mutate(ctx.orgType, (db) => {
      const phone = normalisePhone(req.phone);
      let parent = db.parents.find((p) => normalisePhone(p.phone) === phone);
      if (!parent) {
        parent = { id: newId("p"), orgId: db.org.id, name: req.name.trim(), phone: `${phone.slice(0, 5)} ${phone.slice(5)}`, locale: "en", channels: { inApp: true, whatsapp: false, sms: false, email: false } };
        db.parents.push(parent);
      }
      const at = nowIso();
      db.consents.push({ parentId: parent.id, scope: "privacy_notice", noticeVersion: req.noticeVersion, accepted: true, at });
      db.consents.push({ parentId: parent.id, scope: "ai_checking", noticeVersion: req.noticeVersion, accepted: true, at });
      // The student may not exist (typo): the request is still stored and the approver sees the mismatch.
      const student = db.students.find((s) => s.admissionNo.toUpperCase() === req.admissionNo.trim().toUpperCase());
      const link: ParentLink = { id: newId("l"), parentId: parent.id, studentId: student?.id ?? "", relationship: req.relationship, status: "pending", requestedAt: at, admissionNoEntered: req.admissionNo.trim() };
      db.links.push(link);
      // BACKEND: the class teacher's "parent requests" count picks this up (Phase 4).
      db.audit.unshift({ id: newId("au"), actorName: parent.name, actorRole: "parent", action: "consent.give", target: `privacy notice ${req.noticeVersion}`, at });
      db.audit.unshift({ id: newId("au"), actorName: parent.name, actorRole: "parent", action: "parent_link.request", target: req.admissionNo.trim(), at });
      return { linkId: link.id };
    });
  });
}

export interface JoinStatus {
  status: ParentLink["status"];
  orgName: string;
  requestedAt: string;
}

/** The person who made the request: its status. Child details only appear in the app after approval. */
export function getJoinStatus(linkId: string): Promise<JoinStatus> {
  return call("read", async (ctx) => {
    const db = await getDb(ctx.orgType);
    const link = db.links.find((l) => l.id === linkId);
    if (!link) throw new ApiError("not_found");
    return { status: link.status, orgName: db.org.name, requestedAt: link.requestedAt };
  });
}

/**
 * DEMO ONLY (never in production): pretend the class teacher decided, so the pending
 * screen can be shown changing. The real approval screen is built in Phase 4/5.
 */
export function demoDecideJoin(linkId: string, decision: "approved" | "rejected"): Promise<void> {
  return call("write", (ctx) =>
    mutate(ctx.orgType, (db) => {
      const link = db.links.find((l) => l.id === linkId);
      if (!link) throw new ApiError("not_found");
      link.status = decision;
      link.decidedAt = nowIso();
      link.decidedBy = db.admins[0]?.id;
      audit(db, { ...ctx, viewer: { role: "admin", userId: db.admins[0].id } }, decision === "approved" ? "parent_link.approve" : "parent_link.reject", link.admissionNoEntered);
    }),
  );
}
