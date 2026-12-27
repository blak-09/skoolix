import { expect, it, vi, afterEach } from "vitest";
import { rasterize, MAX_UPLOAD } from "@/server/checking/pdf";
import { websiteAiConfig } from "@/lib/ai/config";
import { paper } from "../helpers/paper";

afterEach(() => { vi.unstubAllEnvs(); });
it("rejects invalid input, oversized input and an unconfigured renderer", async () => {
  vi.stubEnv("SKOOLIX_PDFTOPPM","");
  await expect(rasterize(Buffer.from("photo"))).rejects.toThrow("pdf_invalid");
  await expect(rasterize(Buffer.alloc(MAX_UPLOAD+1))).rejects.toThrow("pdf_invalid");
  await expect(rasterize(paper())).rejects.toThrow("pdf_unavailable");
});
it("disables external checking for connected databases even if a synthetic config is supplied", () => {
  vi.stubEnv("DATABASE_URL","synthetic").stubEnv("SKOOLIX_DATA_DIR","memory").stubEnv("SKOOLIX_DEMO","1")
    .stubEnv("SKOOLIX_SYNTHETIC_AI","1").stubEnv("GEMINI_API_KEY","fake").stubEnv("AI_PILOT_CODE","synthetic");
  expect(websiteAiConfig()).toBeNull();
});
it.runIf(!!process.env.SKOOLIX_PDFTOPPM)("renders only 1–6 pages, in order, with no original PDF returned", async () => {
  const pages = await rasterize(paper(2));
  expect(pages).toHaveLength(2);
  expect(pages.every(p => p[0]===255 && p[1]===216)).toBe(true);
  expect(pages[0].equals(pages[1])).toBe(false);
  await expect(rasterize(paper(7))).rejects.toThrow("pdf_pages");
  await expect(rasterize(Buffer.from("%PDF-invalid\n%%EOF"))).rejects.toThrow("pdf_invalid");
});
