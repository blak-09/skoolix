import { expect, test } from "@playwright/test";
import { expectAccessible, settle } from "./helpers";

// Every school colour must keep text readable (4.5:1) on the busiest screens of each role.
const THEMES = ["navy", "maroon", "forest", "royal"] as const;
const SCREENS = [
  ["/parent", "Home"],
  ["/teacher/attendance", "Class 8 B"],
  ["/admin", "Dashboard"],
] as const;

test.describe("accessibility across school colours", () => {
  test.skip(
    ({ isMobile }) => isMobile,
    "colour contrast does not depend on screen size",
  );
  for (const theme of THEMES) {
    test(`${theme}: main screens pass the WCAG AA check`, async ({ page }) => {
      await page.addInitScript((themeId) => {
        localStorage.setItem(
          "skoolix-demo-settings",
          JSON.stringify({ state: { themeId }, version: 1 }),
        );
      }, theme);
      for (const [path, heading] of SCREENS) {
        await page.goto(path);
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        await expect(
          page.getByRole("heading", { name: heading, exact: true }).first(),
        ).toBeVisible();
        await settle(page);
        await expectAccessible(page);
      }
    });
  }

  test("with reduced motion, numbers appear at once", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/admin");
    await expect(page.getByText("80", { exact: true }).first()).toBeVisible({
      timeout: 3000,
    });
  });
});
