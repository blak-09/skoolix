import {randomUUID} from "node:crypto";
import {mkdirSync, renameSync, writeFileSync} from "node:fs";
import {join} from "node:path";
import {AiVendorError, type AiChecker} from "../src/lib/ai/checker";
import {evaluateSheet, model, sheet} from "./synthetic-maths";

type Entry =
  | {status: "NOT_RUN" | "RUNNING"}
  | {status: "PREPARED"; questions: number; pngBytes: number}
  | {status: "ERROR"; error: string}
  | ({status: "PASS" | "REVIEW"} & Awaited<ReturnType<typeof evaluateSheet>>);

function safeError(error: unknown) {
  if (!(error instanceof AiVendorError)) return "Check local setup or response format";
  if (/^gemini [0-9]{3}$/.test(error.message)) return error.message;
  return ["not_configured","timeout","rejected","unavailable"].includes(error.reason)
    ? error.reason : "Provider error";
}

export async function runSynthetic(directory: string, createChecker?: () => AiChecker) {
  const mode = createChecker ? "live" : "offline";
  const startedAt = new Date().toISOString();
  const id = startedAt.replace(/[:.]/g, "-") + "-" + randomUUID();
  const file = join(directory, mode + "-" + id + ".json");
  const latest = join(directory, "latest-" + mode + ".json");
  const results: Record<"homework" | "exam", Entry> = {
    homework: {status:"NOT_RUN"}, exam: {status:"NOT_RUN"},
  };
  mkdirSync(directory, {recursive:true, mode:0o700});
  function save(status: "RUNNING" | "PREPARED" | "PASS" | "REVIEW" | "ERROR") {
    const json = JSON.stringify({
      id, startedAt, updatedAt:new Date().toISOString(), mode, status, model,
      synthetic:true, expectedTotal:2, maximum:4, results,
    }, null, 2) + "\n";
    for (const path of [file, latest]) {
      const temp = path + "." + randomUUID() + ".tmp";
      writeFileSync(temp, json, {flag:"wx", mode:0o600});
      renameSync(temp, path);
    }
  }
  // Verify storage before any request, then checkpoint each completed result.
  save("RUNNING");
  console.log("Report:",file);
  let checker: AiChecker | undefined;
  let review = false;
  for (const name of ["homework","exam"] as const) {
    const kind = name === "exam" ? "test" : "homework";
    results[name] = {status:"RUNNING"};
    save("RUNNING");
    try {
      if (!createChecker) {
        const {data, request} = await sheet(kind);
        results[name] = {status:"PREPARED", questions:request.key.length, pngBytes:data.length};
      } else {
        checker ??= createChecker();
        const report = await evaluateSheet(checker, kind);
        results[name] = {...report, status:report.passed ? "PASS" : "REVIEW"};
        review ||= !report.passed;
        console.log(name, model);
        console.table(report.rows);
        console.log("Raw marks", report.total, "/ 4. Expected 2 / 4.", report.flags);
        console.log(results[name].status);
      }
    } catch (error) {
      const message = safeError(error);
      results[name] = {status:"ERROR", error:message};
      save("ERROR");
      console.error(name, "stopped.", message, "No retry or fallback.");
      return 2;
    }
    save(name === "homework" ? "RUNNING" : !createChecker ? "PREPARED" : review ? "REVIEW" : "PASS");
  }
  if (!createChecker) console.log("Offline preparation only. No inference. Each expected score is 2/4.");
  return review ? 1 : 0;
}
