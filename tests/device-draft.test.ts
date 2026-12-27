import { afterEach, expect, it, vi } from "vitest";
import { deviceDraft } from "@/lib/ai/device";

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
