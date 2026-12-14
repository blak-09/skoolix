import { describe, expect, it } from "vitest";
import { demoHindi, inHindi } from "@/lib/fixtures/hindi";

describe("demo data in Hindi (demo only)", () => {
  it("translates test names, homework titles and feedback", () => {
    expect(demoHindi("Unit test 2: Force and pressure")).toBe("यूनिट टेस्ट 2: बल और दाब");
    expect(demoHindi("Squares and square roots (practice 3)")).toBe("वर्ग और वर्गमूल (अभ्यास 3)");
    expect(demoHindi("Q3: Divide 3 by 5.")).toBe("Q3: 3 को 5 से भाग दें।");
  });

  it("leaves unknown text, names and ids untouched", () => {
    expect(demoHindi("Aarav Gupta")).toBe("Aarav Gupta");
    const row = { id: "Integers", studentId: "s-1", title: "Integers", lines: [{ text: "Integers" }] };
    expect(inHindi(row)).toEqual({ id: "Integers", studentId: "s-1", title: "पूर्णांक", lines: [{ text: "Integers" }] });
  });

  it("never changes the shared object it was given", () => {
    const row = { title: "Motion" };
    inHindi(row);
    expect(row.title).toBe("Motion");
  });
});
