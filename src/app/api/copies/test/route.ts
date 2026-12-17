import { getDb } from "@/server/db";
import { getFileStore } from "@/server/files";
import { json, kickWorker, readUpload, UUID } from "@/server/checking/http";
import { submitTestCopy } from "@/server/checking/upload";

/** POST: add one student's test copy. Fields: testId, studentId, page (1 to 6 photos). */
export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const up = await readUpload(req);
  if (up instanceof Response) return up;
  const testId = String(up.form.get("testId") ?? "");
  const studentId = String(up.form.get("studentId") ?? "");
  if (!UUID.test(testId) || !UUID.test(studentId)) return json({ error: "not_allowed" }, 400);
  const out = await submitTestCopy(await getDb(), getFileStore(), up.who, { testId, studentId, pages: up.pages });
  if (!out.ok) return json({ error: out.error }, out.error === "not_allowed" ? 403 : 400);
  kickWorker();
  return json({ id: out.id, status: out.status });
}
