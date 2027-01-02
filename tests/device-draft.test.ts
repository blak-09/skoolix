import { afterEach, expect, it, vi } from "vitest";
import { draftQuestions, deviceDraft, verifyDevice } from "@/lib/ai/device";

const run = () => deviceDraft("homework", [{ no: "1", answer: "4", marks: 2 }], ["12345678-1234-4123-8123-123456789012"]);
const answer = {
  questions: [{ no: "1", studentWrote: "4", marks: 2, verdict: "right", confidence: 0.99, reason: "Matches" }],
  instructionsOnPage: false, pageReadable: true, feedback: "Well done",
};

function setup(status: string, output: object) {
  const destroy = vi.fn();
  const prompt = vi.fn(async () => JSON.stringify(output));
  const create = vi.fn(async () => ({ destroy, prompt }));
  const fetch = vi.fn(async () => new Response("synthetic", { headers: { "Content-Type": "image/jpeg" } }));
  vi.stubGlobal("LanguageModel", { availability: async () => status, create });
  vi.stubGlobal("fetch", fetch);
  return { fetch, create, destroy, prompt };
}
afterEach(() => vi.unstubAllGlobals());

it.each(["downloadable", "downloading", "unavailable"])("skips pages and model creation when %s", async status => {
  const mock = setup(status, answer);
  expect(await run()).toBeNull();
  expect(mock.create).not.toHaveBeenCalled();
  expect(mock.fetch).not.toHaveBeenCalled();
});

it("only reads one private page and keeps even confident homework in review", async () => {
  const mock = setup("available", answer);
  expect(await run()).toMatchObject({ total: 2, max: 2, status: "needs_teacher" });
  expect(mock.fetch).toHaveBeenCalledExactlyOnceWith("/api/copies/file/12345678-1234-4123-8123-123456789012",
    expect.objectContaining({ mode: "same-origin", redirect: "error", cache: "no-store" }));
  expect(mock.prompt).toHaveBeenCalledOnce();
  expect(mock.destroy).toHaveBeenCalledOnce();
});

it.each([{ questions: [] }, { pageReadable: false }, { instructionsOnPage: true }])("rejects unsafe drafts %o", async change => {
  const mock = setup("available", { ...answer, ...change });
  await expect(run()).rejects.toThrow("manual review");
  expect(mock.destroy).toHaveBeenCalledOnce();
});

const exam = (rubric?:string) => deviceDraft("test", [
  {no:"1",question:"2 + 2",answer:"4",marks:2,rubric},
],["12345678-1234-4123-8123-123456789012"]);

it("separates exam criteria from homework coaching", async () => {
  const partial = {...answer, questions:[{...answer.questions[0],verdict:"partly",marks:1}]};
  const mock = setup("available",partial);
  await expect(exam()).rejects.toThrow("manual review");
  await expect(exam("One mark for method")).resolves.toMatchObject({kind:"test",status:"suggested",total:1});
  expect(JSON.stringify(mock.create.mock.calls)).toContain("Exam:");
  expect(JSON.stringify(mock.prompt.mock.calls)).toContain("One mark for method");
  await run();
  expect(JSON.stringify(mock.create.mock.calls)).toContain("Homework:");
});

it.each([{marks:4},{marks:0.25},{studentWrote:""},{reason:""},{verdict:"wrong"}])("withholds inconsistent marks %o",async patch=>{
  const mock=setup("available",{...answer,questions:[{...answer.questions[0],...patch}]});
  await expect(run()).rejects.toThrow("manual review");
  expect(mock.destroy).toHaveBeenCalledOnce();
});

it("rejects duplicate question labels before reading any files",async()=>{
  const mock=setup("available",answer);
  await expect(deviceDraft("homework",["1","Q.1"].map(no=>({no,answer:"4",marks:1})),[])).rejects.toThrow("invalid answer key");
  expect(mock.fetch).not.toHaveBeenCalled();
});

const diagnostic = { ...answer, questions: [
  answer.questions[0],
  { no: "2", studentWrote: "9", marks: 0, verdict: "wrong", confidence: 0.99, reason: "Incorrect sum" },
] };
it.each(["homework","test"] as const)("checks %s without accessing a private file", async kind => {
  const mock = setup("available", diagnostic);
  const image = new Blob(["synthetic"], { type: "image/png" });
  await expect(verifyDevice(kind, image)).resolves.toMatchObject({passed:true,result:{kind,total:2,max:4}});
  expect(mock.fetch).not.toHaveBeenCalled();
  expect(mock.destroy).toHaveBeenCalledOnce();
});
it("requires correct transcription even when totals match", async () => {
  setup("available", {...diagnostic,questions:[diagnostic.questions[0],{...diagnostic.questions[1],studentWrote:"7"}]});
  await expect(verifyDevice("test",new Blob())).resolves.toMatchObject({passed:false});
});
it("stops cancelled checks before model creation", async () => {
  const mock = setup("available", diagnostic);
  await expect(verifyDevice("test",new Blob(),AbortSignal.abort())).rejects.toThrow();
  expect(mock.create).not.toHaveBeenCalled();
});

it("drafts teacher questions only with an available device model",async()=>{
  const output={questions:[{question:"2+2",answer:"4",marks:1,rubric:"One mark for 4"}]};
  const off=setup("downloadable",output);
  expect(await draftQuestions("homework","Addition",[])).toBeNull();
  expect(off.create).not.toHaveBeenCalled();
  const local=setup("available",output);
  expect(await draftQuestions("test","Addition",[new Blob(["synthetic"])])).toEqual(output.questions);
  expect(local.destroy).toHaveBeenCalledOnce();
  expect(local.fetch).not.toHaveBeenCalled();
  const bad=setup("available",{questions:[{...output.questions[0],marks:-1}]});
  await expect(draftQuestions("test","Addition",[])).rejects.toThrow();
  expect(bad.destroy).toHaveBeenCalledOnce();
});
