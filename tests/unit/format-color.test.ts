import { describe, expect, it } from "vitest";
import { academicYear, formatDate, formatNumber } from "@/lib/format";
import { accessibleBrand, contrastRatio } from "@/lib/color";

describe("dates and numbers", () => {
  it("shows dates as DD/MM/YYYY", () => {
    expect(formatDate(new Date(2026, 11, 3))).toBe("03/12/2026");
    expect(formatDate(null)).toBe("");
  });

  it("academic year runs April to March", () => {
    expect(academicYear(new Date(2026, 11, 13)).label).toBe("2026-27");
    expect(academicYear(new Date(2027, 1, 10)).label).toBe("2026-27");
    expect(academicYear(new Date(2027, 3, 1))).toEqual({ label: "2027-28", startsOn: "2027-04-01", endsOn: "2028-03-31" });
  });

  it("uses Indian number grouping", () => {
    expect(formatNumber(240000)).toBe("2,40,000");
  });
});

describe("brand colour contrast", () => {
  it("the Skoolix colours meet 4.5:1 with white text", () => {
    expect(contrastRatio("#15707A", "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio("#14213D", "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
  });

  it("darkens a light school colour until white text is readable", () => {
    const fixed = accessibleBrand("#F28C28"); // orange is too light behind white text
    expect(contrastRatio("#F28C28", "#FFFFFF")).toBeLessThan(4.5);
    expect(contrastRatio(fixed, "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
  });

  it("leaves an already dark colour alone and rejects junk", () => {
    expect(accessibleBrand("#14213D")).toBe("#14213D");
    expect(accessibleBrand("red")).toBe("#15707A");
  });
});
