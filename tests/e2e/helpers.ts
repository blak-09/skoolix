import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

/** WCAG 2.2 AA check of the whole page. Fails with a readable list of problems. */
export async function expectAccessible(page: Page) {
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  const problems = result.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => `${n.target.join(" ")} ${n.html.slice(0, 160)}`).slice(0, 3).join(" | ")})`);
  expect(problems).toEqual([]);
}

/** Wait until loading skeletons are gone and count-up numbers have settled. */
export async function settle(page: Page) {
  await expect(page.locator('[role="status"]:has(.animate-shimmer)')).toHaveCount(0);
  await page.waitForTimeout(1200);
}
