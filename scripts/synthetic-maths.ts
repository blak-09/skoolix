import sharp from "sharp";
import { AiOutput, buildResult, CheckRequest, norm, type CheckKind } from "../src/lib/ai/schema";
import type { AiChecker } from "../src/lib/ai/checker";

export const model = "gemini-3.5-flash-lite";

const references = [
  { no: "1", question: "72 times 10", answer: "720", written: "720", expected: 2, verdict: "right" },
  { no: "2", question: "6 times 4", answer: "24", written: "99", expected: 0, verdict: "wrong" },
] as const;

export async function sheet(kind: CheckKind) {
  const request = CheckRequest.parse({
    kind, subject: "Mathematics", locale: "en",
    key: references.map(({ no, question, answer }) => ({
      no, question, answer, marks: 2,
      rubric: kind === "test" ? "Two marks for the correct final answer, otherwise zero." : undefined,
    })),
  });
  const lines = references.map(({no, written}, i) =>
    `<text x="65" y="${105 + i * 135}">Q${no}.    ${written}</text>`).join("");
  const data = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="720" height="330">
    <rect width="100%" height="100%" fill="white"/>
    <g font-family="sans-serif" font-size="56" fill="#14213d">${lines}</g></svg>`)).png().toBuffer();
  return { request, data };
}

export async function evaluateSheet(checker: AiChecker, kind: CheckKind) {
  const { request, data } = await sheet(kind);
  const response = await checker.check(request, [{ mime: "image/png", data }]);
  const output = AiOutput.parse(response.raw);
  const result = buildResult(output, request, {model, costPaise: 0});
  if (result.flags.includes("invalid_output")) throw Error("Question mismatch");
  const rows = references.map(ref => {
    const q = output.questions.find(item => norm(item.no) === ref.no);
    if (!q) throw Error("Missing question");
    const read = q.studentWrote.trim() === ref.written;
    // Compare raw marks too. Normalization must never turn a wrong score into a pass.
    return {
      question: ref.no, written: ref.written, key: ref.answer, readCorrectly: read,
      expectedVerdict: ref.verdict, verdict: q.verdict, expectedMarks: ref.expected, marks: q.marks,
      passed: read && q.marks === ref.expected && q.verdict === ref.verdict && !!q.reason.trim(),
    };
  });
  const total = rows.reduce((sum, row) => sum + row.marks, 0);
  const passed = rows.every(row => row.passed) && total === 2 && result.total === 2 &&
    result.max === 4 && !result.flags.length && !!output.feedback.trim();
  return { rows, total, flags: result.flags, passed };
}
