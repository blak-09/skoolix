import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import {mkdtempSync, readdirSync, readFileSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {runSynthetic} from "../scripts/synthetic-report";
import {GeminiChecker} from "@/lib/ai/gemini";
import {evaluateSheet, model} from "../scripts/synthetic-maths";

const correct = {
  questions: [
    {no:"1", studentWrote:"720", marks:2, verdict:"right", reason:"Matches", confidence:0.99},
    {no:"2", studentWrote:"99", marks:0, verdict:"wrong", reason:"Incorrect product", confidence:0.99},
  ],
  feedback:"Try question two again.", instructionsOnPage:false, pageReadable:true,
};
const checker = new GeminiChecker("offline-placeholder",model);
function intercept(output: unknown, status=200) {
  const mock = vi.fn(async (_url:string, init:RequestInit) => {
    expect(init.method).toBe("POST");
    return Response.json({candidates:[{content:{parts:[{text:JSON.stringify(output)}]}}]}, {status});
  });
  vi.stubGlobal("fetch",mock);
  return mock;
}
afterEach(()=>vi.unstubAllGlobals());

it.each(["homework","test"] as const)("sends one generated image and a separate %s key", async kind=>{
  const mock=intercept(correct);
  await expect(evaluateSheet(checker, kind)).resolves.toMatchObject({passed:true,total:2});
  expect(mock).toHaveBeenCalledOnce();
  const [url,init]=mock.mock.calls[0];
  expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models/"+model+":generateContent");
  const parts=JSON.parse(String(init.body)).contents[0].parts;
  expect(parts).toHaveLength(2);
  expect(parts[0].text).toContain(kind==="test"?"Exam:":"Homework:");
  expect(parts[0].text).not.toMatch(/expected|written|99|verdict/);
  expect(parts[0].text.includes('"rubric"')).toBe(kind==="test");
  expect(parts[1].inlineData.mimeType).toBe("image/png");
  expect(parts[1].inlineData.data.startsWith("iVBORw0KGgo")).toBe(true);
});

it.each([{studentWrote:"97"},{verdict:"not_attempted"},{confidence:0.4},{reason:" "}])(
  "rejects a misleading 2/4 with %o", async change=>{
    intercept({...correct, questions:[correct.questions[0],{...correct.questions[1],...change}]});
    await expect(evaluateSheet(checker,"test")).resolves.toMatchObject({passed:false,total:2});
  });

it("rejects inconsistent raw marks even if normalization would fix them", async()=>{
  intercept({...correct,questions:correct.questions.map(q=>({...q,marks:1}))});
  await expect(evaluateSheet(checker,"homework")).resolves.toMatchObject({passed:false,total:2});
});

it("rejects duplicate question numbers", async()=>{
  intercept({...correct,questions:[correct.questions[0],correct.questions[0]]});
  await expect(evaluateSheet(checker,"test")).rejects.toThrow("Question mismatch");
});

it("stops on quota failure without retrying or returning sample marks",async()=>{
  const mock=intercept(correct,429);
  await expect(evaluateSheet(checker,"homework")).rejects.toThrow("gemini 429");
  expect(mock).toHaveBeenCalledOnce();
});

describe("synthetic reports with offline provider responses",()=>{
  let dir:string;
  const latest = (mode="live") => readFileSync(join(dir,"latest-"+mode+".json"),"utf8");
  beforeEach(()=>{
    dir=mkdtempSync(join(tmpdir(),"skoolix-reports-"));
    for (const method of ["log","table","error"] as const) vi.spyOn(console,method).mockImplementation(()=>{});
  });
  afterEach(()=>{
    vi.restoreAllMocks();
    rmSync(dir,{recursive:true,force:true});
  });
  it("preserves separate histories and never stores raw provider text or credentials",async()=>{
    const calls=intercept({...correct,feedback:"private-feedback-marker"});
    expect(await runSynthetic(dir,()=>checker)).toBe(0);
    const first=latest();
    expect(JSON.parse(first)).toMatchObject({status:"PASS",results:{
      homework:{status:"PASS",total:2},exam:{status:"PASS",total:2},
    }});
    expect(first).not.toMatch(/offline-placeholder|private-feedback-marker|image\/png|inlineData/);
    expect(await runSynthetic(dir)).toBe(0);
    expect(calls).toHaveBeenCalledTimes(2);
    expect(JSON.parse(latest("offline")).status).toBe("PREPARED");
    expect(latest()).toBe(first);
    intercept({...correct,pageReadable:false});
    expect(await runSynthetic(dir,()=>checker)).toBe(1);
    expect(JSON.parse(latest()).status).toBe("REVIEW");
    const history=readdirSync(dir).filter(f=>f.startsWith("live-"));
    expect(history).toHaveLength(2);
    expect(history.map(f=>readFileSync(join(dir,f),"utf8"))).toContain(first);
  });
  it("retains homework when the exam hits a quota error",async()=>{
    const calls=intercept(correct,429);
    calls.mockResolvedValueOnce(Response.json({candidates:[{content:{parts:[{text:JSON.stringify(correct)}]}}]}));
    expect(await runSynthetic(dir,()=>checker)).toBe(2);
    expect(calls).toHaveBeenCalledTimes(2);
    expect(JSON.parse(latest())).toMatchObject({status:"ERROR",results:{
      homework:{status:"PASS",total:2},exam:{status:"ERROR",error:"gemini 429"},
    }});
  });
  it("redacts setup errors and leaves the exam unattempted",async()=>{
    expect(await runSynthetic(dir,()=>{throw Error("sensitive-marker");})).toBe(2);
    expect(latest()).not.toContain("sensitive-marker");
    expect(JSON.parse(latest()).results.exam.status).toBe("NOT_RUN");
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("sensitive-marker");
  });
});
