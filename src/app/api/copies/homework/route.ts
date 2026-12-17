import { getDb } from "@/server/db";
import { getFileStore } from "@/server/files";
import { json, kickWorker, readUpload, UUID } from "@/server/checking/http";
import { submitHomework } from "@/server/checking/upload";

/** POST: hand in a homework copy. Fields: assignmentId, studentId, page (1 to 6 photos). */
export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const up = await readUpload(req);
  if (up instanceof Response) return up;
  const assignmentId = String(up.form.get("assignmentId") ?? "");
  const studentId = String(up.form.get("studentId") ?? "");
  if (!UUID.test(assignmentId) || !UUID.test(studentId)) return json({ error: "not_allowed" }, 400);
  const out = await submitHomework(await getDb(), getFileStore(), up.who, { assignmentId, studentId, pages: up.pages });
  if (!out.ok) return json({ error: out.error }, out.error === "not_allowed" ? 403 : 400);
  if (out.status === "checking") kickWorker();
  return json({ id: out.id, status: out.status });
}
