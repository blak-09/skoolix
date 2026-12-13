import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";

/** WCAG 2.2 AA check (axe) on the main screens, in English and Hindi. */
async function expectNoViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  const summary = results.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.length} × ${v.help}`);
  expect(summary).toEqual([]);
}

const publicPages = ["/", "/login", "/join", "/privacy"];

for (const path of publicPages) {
  test(`public page ${path} has no accessibility problems`, async ({ page }) => {
    await page.goto(path);
    await expectNoViolations(page);
  });
}

test("admin screens have no accessibility problems", async ({ page }) => {
  await login(page, "principal@sunrise.test");
  for (const path of ["/admin", "/admin/setup", "/admin/setup?step=2", "/admin/setup?step=4", "/admin/groups", "/admin/teachers", "/admin/students", "/admin/students/import", "/admin/parent-requests", "/settings"]) {
    await page.goto(path);
    await expect(page.locator("main h1")).toBeVisible();
    await expectNoViolations(page);
  }
});

test("teacher and parent screens have no accessibility problems", async ({ page }) => {
  await login(page, "meena@sunrise.test");
  for (const path of ["/teacher", "/teacher/classes", "/teacher/parent-requests"]) {
    await page.goto(path);
    await expect(page.locator("main h1")).toBeVisible();
    await expectNoViolations(page);
  }
  await login(page, "asha@parents.test");
  await page.goto("/parent");
  await expect(page.locator("main h1")).toBeVisible();
  await expectNoViolations(page);
});

test("Hindi screens render in Devanagari and pass the accessibility check", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "hi", url: "http://localhost:3100" }]);
  await page.goto("/login");
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("लॉग इन");
  await expectNoViolations(page);
  await page.goto("/join");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("अपने बच्चे के स्कूल से जुड़ें");
  await expectNoViolations(page);
});
