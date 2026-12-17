import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { sniff } from "@/lib/ai/run";
import type { Db } from "@/server/db/types";
import type { FileStore } from "@/server/files";

/** One copy: at most 6 pages, each at most 4 MB after the phone has shrunk it. */
export const MAX_PAGES = 6;
export const MAX_PAGE_BYTES = 4 * 1024 * 1024;

export type UploadError = "bad_file" | "not_allowed" | "too_many_attempts";
export type UploadOutcome = { ok: true; id: string; status: "checking" | "needs_teacher" } | { ok: false; error: UploadError };

/**
 * Hand in a homework copy (parent in child mode, scan corner or teacher). Runs as the signed-in
 * user, so the database decides whether they may. Photos are stored privately, then the AI
 * check is queued. If anything fails, the stored photos are removed again.
 */
export async function submitHomework(db: Db, store: FileStore, who: { userId: string; ip: string | null }, input: { assignmentId: string; studentId: string; pages: Buffer[] }): Promise<UploadOutcome> {
  const pages = checkPages(input.pages);
  if (!pages) return { ok: false, error: "bad_file" };
  return db
    .asUser(who, async (tx) => {
      const [a] = await tx.query<{ org_id: string }>("select org_id from public.homework_assignments where id = $1", [input.assignmentId]);
      if (!a) return { ok: false as const, error: "not_allowed" as const };
      const [{ id }] = await tx.query<{ id: string }>("select public.start_submission($1, $2) as id", [input.assignmentId, input.studentId]);
      const saved = await savePages(store, a.org_id, "hw", id, pages);
      try {
        const [{ s }] = await tx.query<{ s: "checking" | "needs_teacher" }>("select public.add_copy_files($1, null, $2) as s", [id, JSON.stringify(saved)]);
        return { ok: true as const, id, status: s };
      } catch (e) {
        await store.remove(saved.map((f) => f.path));
        throw e;
      }
    })
    .catch((e: Error) => ({ ok: false as const, error: dbError(e) }));
}

/** Add (or replace) one student's test copy. Teachers, admins and the scan corner. */
export async function submitTestCopy(db: Db, store: FileStore, who: { userId: string; ip: string | null }, input: { testId: string; studentId: string; pages: Buffer[] }): Promise<UploadOutcome> {
  const pages = checkPages(input.pages);
  if (!pages) return { ok: false, error: "bad_file" };
  return db
    .asUser(who, async (tx) => {
      const [t] = await tx.query<{ org_id: string }>("select org_id from public.tests where id = $1", [input.testId]);
      if (!t) return { ok: false as const, error: "not_allowed" as const };
      const old = await tx.query<{ storage_path: string }>(
        "select f.storage_path from public.copy_files f join public.test_copies c on c.id = f.test_copy_id where c.test_id = $1 and c.student_id = $2",
        [input.testId, input.studentId],
      );
      const [{ id }] = await tx.query<{ id: string }>("select public.add_test_copy($1, $2) as id", [input.testId, input.studentId]);
      const saved = await savePages(store, t.org_id, "test", id, pages);
      try {
        await tx.query("select public.add_copy_files(null, $1, $2)", [id, JSON.stringify(saved)]);
      } catch (e) {
        await store.remove(saved.map((f) => f.path));
        throw e;
      }
      // The replaced pages are no longer needed.
      await store.remove(old.map((o) => o.storage_path)).catch(() => {});
      return { ok: true as const, id, status: "checking" as const };
    })
    .catch((e: Error) => ({ ok: false as const, error: dbError(e) }));
}

function checkPages(pages: Buffer[]) {
  if (pages.length < 1 || pages.length > MAX_PAGES) return null;
  const out: { data: Buffer; mime: string }[] = [];
  for (const data of pages) {
    const mime = sniff(data);
    if (!mime || data.length < 1000 || data.length > MAX_PAGE_BYTES) return null;
    out.push({ data, mime });
  }
  return out;
}

async function savePages(store: FileStore, orgId: string, kind: "hw" | "test", copyId: string, pages: { data: Buffer; mime: string }[]) {
  const folder = `${orgId}/${kind}/${copyId}/${randomUUID()}`;
  const saved: { path: string; page: number; mime: string; bytes: number; sha256: string }[] = [];
  try {
    for (const [i, p] of pages.entries()) {
      const path = `${folder}/${i + 1}.${p.mime.split("/")[1].replace("jpeg", "jpg")}`;
      await store.put(path, p.data, p.mime);
      saved.push({ path, page: i + 1, mime: p.mime, bytes: p.data.length, sha256: createHash("sha256").update(p.data).digest("hex") });
    }
  } catch (e) {
    await store.remove(saved.map((s) => s.path));
    throw e;
  }
  return saved;
}

function dbError(e: Error): UploadError {
  if (/too_many_attempts/.test(e.message)) return "too_many_attempts";
  if (/not_allowed|row-level security|permission denied/.test(e.message)) return "not_allowed";
  if (/invalid_files/.test(e.message)) return "bad_file";
  throw e;
}
