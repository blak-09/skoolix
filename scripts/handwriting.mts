import { randomBytes } from "node:crypto";
import { constants, copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import { aiConfig } from "../src/lib/ai/config";
import { MAX_PAGES, MAX_TOTAL_BYTES, runCheck, sniff } from "../src/lib/ai/run";
import { CheckRequest, KeyItem, Verdict, type CheckResult } from "../src/lib/ai/schema";

// Keep real work outside the repository, public assets and Playwright reports.
const dir = join(homedir(), "Skoolix-handwriting");
const input = join(dir, "answer-key.json");
const halfMark = z.number().min(0).max(100).multipleOf(0.5);
const question = KeyItem.extend({
  no: z.string().regex(/^\d{1,4}[a-zA-Z]?$/),
  marks: halfMark.positive(),
  expectedMarks: halfMark,
  expectedVerdict: Verdict.exclude(["unreadable"]),
  expectedText: z.string().trim().max(500),
}).strict().refine((q) => {
  if (q.expectedVerdict === "not_attempted") return !q.expectedText && q.expectedMarks === 0;
  if (!q.expectedText) return false;
  if (q.expectedVerdict === "right") return q.expectedMarks === q.marks;
  if (q.expectedVerdict === "wrong") return q.expectedMarks === 0;
  return q.expectedMarks > 0 && q.expectedMarks < q.marks;
});
const sheet = z.object({
  subject: CheckRequest.shape.subject,
  locale: CheckRequest.shape.locale,
  pages: z.array(z.string().regex(/^page-[1-4]\.(jpg|jpeg|png|webp)$/i)).min(1).max(MAX_PAGES),
  questions: z.array(question).min(1).max(40),
}).strict();
type Sheet = z.infer<typeof sheet>;

class InputError extends Error {}
function loadSheet() {
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(input, "utf8").replace(/^\uFEFF/, ""));
  } catch {
    throw new InputError("Check answer-key.json exists and contains valid UTF-8 JSON.");
  }
  const parsed = sheet.safeParse(json);
  if (!parsed.success) {
    const path = parsed.error.issues[0].path.join(".") || "root";
    throw new InputError("Invalid answer-key.json field or inconsistent grading at " + path + " (indices start at 0).");
  }
  const data = parsed.data;
  const ids = data.questions.map(q => q.no.toLowerCase());
  if (new Set(ids).size !== ids.length) throw new InputError("Duplicate question number.");
  if (new Set(data.pages.map(p => p.toLowerCase())).size !== data.pages.length)
    throw new InputError("Duplicate page filename.");
  const form = new FormData();
  let size = 0;
  for (const name of data.pages) {
    const path = join(dir, name);
    if (!existsSync(path)) throw new InputError("Missing " + name);
    const stat = lstatSync(path);
    size += stat.size;
    if (!stat.isFile() || stat.size < 1000 || size > MAX_TOTAL_BYTES)
      throw new InputError("Use regular images of at least 1000 bytes each, 4 MiB combined maximum.");
    const bytes = readFileSync(path);
    const mime = sniff(bytes);
    if (!mime || mime !== "image/" + name.split(".")[1].toLowerCase().replace(/^jpg$/, "jpeg"))
      throw new InputError("File signature and extension disagree for " + name);
    form.append("page", new Blob([new Uint8Array(bytes)], { type: mime }), name);
  }
  // Explicit allowlist: the human assessment must never be included in the model prompt.
  const request = CheckRequest.parse({
    kind: "test", subject: data.subject, locale: data.locale,
    key: data.questions.map(({ no, question, answer, marks }) => ({ no, question, answer, marks })),
  });
  form.set("request", JSON.stringify(request));
  return { data, form };
}

const normalize = (s: string) => s.normalize("NFC").trim().replace(/\s+/gu, " ");
function compare(data: Sheet, result: CheckResult) {
  if (result.flags.includes("invalid_output"))
    throw new InputError("Invalid or incomplete model response. No accuracy score was calculated.");
  const rows = data.questions.map((ref) => {
    const actual = result.questions.find(q => q.no === ref.no);
    if (!actual) throw new InputError("Missing question in checked result.");
    return {
      no: ref.no, max: ref.marks, expected: ref.expectedMarks, actual: actual.marks,
      marksMatch: ref.expectedMarks === actual.marks,
      expectedVerdict: ref.expectedVerdict, verdict: actual.verdict,
      verdictMatch: ref.expectedVerdict === actual.verdict,
      textMatch: normalize(ref.expectedText) === normalize(actual.studentWrote),
      confidence: actual.confidence,
    };
  });
  const rate = (field: "marksMatch" | "verdictMatch" | "textMatch") => {
    const matched = rows.filter(row => row[field]).length;
    return { matched, outOf: rows.length, percent: Number((100 * matched / rows.length).toFixed(2)) };
  };
  const expected = rows.reduce((n, r) => n + r.expected, 0);
  const max = rows.reduce((n, r) => n + r.max, 0);
  const passed = rows.every(r => r.marksMatch && r.verdictMatch && r.textMatch)
    && result.total === expected && result.max === max && result.flags.length === 0;
  return {
    checkedAt: new Date().toISOString(), passed, expected, actual: result.total, max,
    marksAccuracy: rate("marksMatch"), verdictAccuracy: rate("verdictMatch"),
    transcriptionAccuracy: rate("textMatch"), flags: result.flags, rows,
  };
}

async function main() {
  const mode = process.argv[2];
  if (mode === "prepare") {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    if (!existsSync(input)) copyFileSync("docs/handwriting.example.json", input, constants.COPYFILE_EXCL);
    console.log("Ready: ~/Skoolix-handwriting/answer-key.json. Existing files preserved.");
    return;
  }
  if (mode !== "check" && mode !== "live") throw new InputError("Choose prepare, check or live.");
  const { data, form } = loadSheet();
  console.log("Validated input:", data.pages.length, "page(s),", data.questions.length, "question(s).");
  if (mode === "check") return;

  // Only the user's explicit live command loads local credentials.
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const pilotCode = randomBytes(16).toString("hex");
  const cfg = aiConfig({ ...process.env, AI_PILOT_CODE: pilotCode });
  if (!cfg) throw new InputError("Gemini is not configured. No request sent.");
  form.set("pilotCode", pilotCode);
  const outcome = await runCheck(form, "127.0.0.1", cfg, () => {});
  if (!outcome.ok) throw new InputError("Check failed: " + outcome.error + ". No score produced.");
  const report = compare(data, outcome.result);
  const file = "result-" + Date.now() + ".json";
  console.table(report.rows);
  console.log("Expected / actual / maximum:", report.expected, report.actual, report.max);
  console.log("Exact matches (%): marks", report.marksAccuracy.percent,
    "verdict", report.verdictAccuracy.percent, "transcription", report.transcriptionAccuracy.percent);
  console.log(report.passed ? "PASS" : "REVIEW", report.flags);
  writeFileSync(join(dir, file), JSON.stringify(report, null, 2), { flag: "wx", mode: 0o600 });
  console.log("Report: ~/Skoolix-handwriting/" + file);
  if (!report.passed) process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(error instanceof InputError ? error.message : "Unable to complete check. Verify local files and permissions.");
  process.exitCode = 2;
});
