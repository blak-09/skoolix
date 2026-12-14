import { describe, expect, it } from "vitest";
import { isAllowedFile, judge, measurePixels } from "@/lib/photo-quality";

/** A w×h grey grid: stripes (sharp) or a flat colour (no detail at all). */
function grid(w: number, h: number, fn: (x: number, y: number) => number) {
  const g = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) g[y * w + x] = fn(x, y);
  return g;
}

describe("photo quality gate", () => {
  it("sharp writing on white passes", () => {
    const m = measurePixels(grid(200, 260, (x, y) => (y % 8 < 2 && x % 5 < 3 ? 30 : 240)), 200, 260);
    expect(judge({ ...m, width: 1200, height: 1600 })).toMatchObject({ blurry: false, dark: false, cropped: false });
  });

  it("a page with no detail is blurry", () => {
    const m = measurePixels(grid(200, 260, () => 220), 200, 260);
    expect(judge({ ...m, width: 1200, height: 1600 }).blurry).toBe(true);
  });

  it("a dark photo is dark", () => {
    const m = measurePixels(grid(200, 260, (x, y) => (y % 8 < 2 ? 5 : 40)), 200, 260);
    expect(judge({ ...m, width: 1200, height: 1600 }).dark).toBe(true);
  });

  it("a tiny photo or a thin strip counts as cut off", () => {
    expect(judge({ brightness: 200, sharpness: 900, width: 300, height: 400 }).cropped).toBe(true);
    expect(judge({ brightness: 200, sharpness: 900, width: 3000, height: 900 }).cropped).toBe(true);
  });

  it("only photos and PDFs up to 10 MB are accepted", () => {
    expect(isAllowedFile(new File(["x"], "a.jpg", { type: "image/jpeg" }))).toBe(true);
    expect(isAllowedFile(new File(["x"], "a.pdf", { type: "application/pdf" }))).toBe(true);
    expect(isAllowedFile(new File(["x"], "a.exe", { type: "application/x-msdownload" }))).toBe(false);
    expect(isAllowedFile(new File([], "empty.jpg", { type: "image/jpeg" }))).toBe(false);
  });
});
