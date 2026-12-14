import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { contrastRatio } from "@/lib/color";
import { BRAND, NAVY, NEUTRAL, STATUS, TEAL, THEMES, THEME_IDS, scaleFrom } from "@/lib/theme/palette";

const AA = 4.5;

describe("colour contrast (WCAG 2.2 AA, 4.5:1 for text)", () => {
  for (const id of THEME_IDS) {
    const s = scaleFrom(THEMES[id].base);
    it(`theme ${id}: white text on buttons, brand text on light surfaces`, () => {
      expect(contrastRatio("#FFFFFF", s[600])).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio("#FFFFFF", s[700])).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(s[700], "#FFFFFF")).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(s[700], s[50])).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(s[700], NEUTRAL.cream)).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(s[800], s[100])).toBeGreaterThanOrEqual(AA);
    });
  }

  it("orange call-to-action uses dark navy text (white on orange is too faint)", () => {
    expect(contrastRatio("#FFFFFF", BRAND.orange)).toBeLessThan(AA);
    expect(contrastRatio(BRAND.navy, BRAND.orange)).toBeGreaterThanOrEqual(AA);
  });

  it("body, muted and status text are readable on every surface", () => {
    for (const bg of [NEUTRAL.cream, NEUTRAL.paper, NEUTRAL.surface]) {
      expect(contrastRatio(NEUTRAL.body, bg)).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(NEUTRAL.muted, bg)).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(NEUTRAL.ink, bg)).toBeGreaterThanOrEqual(AA);
    }
    for (const st of Object.values(STATUS)) {
      expect(contrastRatio(st.fg, st.bg)).toBeGreaterThanOrEqual(AA);
      expect(contrastRatio(st.fg, "#FFFFFF")).toBeGreaterThanOrEqual(AA);
    }
    expect(contrastRatio("#FFFFFF", NAVY[600])).toBeGreaterThanOrEqual(AA);
    expect(contrastRatio(TEAL[700], NEUTRAL.cream)).toBeGreaterThanOrEqual(AA);
  });

  it("theme.css is up to date with the palette", () => {
    const before = readFileSync("src/app/theme.css", "utf8");
    execFileSync(process.execPath, ["--import", "tsx", "scripts/gen-theme-css.mts"]);
    expect(readFileSync("src/app/theme.css", "utf8")).toBe(before);
  });
});
