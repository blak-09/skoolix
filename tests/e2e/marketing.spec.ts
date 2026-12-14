import { expect, test } from "@playwright/test";
import { expectAccessible } from "./helpers";

const PAGES = ["/", "/product", "/for-schools", "/for-coaching", "/security", "/pricing", "/about", "/contact", "/privacy", "/terms"];

test.describe("marketing website", () => {
  test("marketing home to demo form: fill it in and see the thank-you", async ({ page, isMobile }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Teachers get their time back");
    if (isMobile) {
      await page.getByRole("button", { name: "Menu" }).click();
      await page.locator("#mobile-menu").getByRole("link", { name: "Request a demo" }).click();
    } else {
      await page.getByRole("banner").getByRole("link", { name: "Request a demo" }).click();
    }
    await expect(page).toHaveURL(/\/contact$/);

    // Empty form: errors are shown and nothing is "sent".
    await page.getByRole("button", { name: "Request a demo" }).last().click();
    await expect(page.getByText("Please write your name.")).toBeVisible();
    await expect(page.getByText("Please enter a 10-digit mobile number.")).toBeVisible();

    await page.getByLabel("Your name").fill("Test Principal");
    await page.getByLabel("Your role").selectOption("principal");
    await page.getByLabel("School or centre name").fill("Demo Public School");
    await page.getByLabel("School", { exact: true }).check();
    await page.getByLabel("City").fill("Delhi");
    await page.getByLabel("Number of students").selectOption("200to500");
    await page.getByLabel("Mobile number").fill("12345");
    await page.getByLabel("Skoolix may contact me about this request.").check();
    await page.getByRole("button", { name: "Request a demo" }).last().click();
    await expect(page.getByText("Please enter a 10-digit mobile number.")).toBeVisible();

    await page.getByLabel("Mobile number").fill("+91 98765 43210");
    await page.getByRole("button", { name: "Request a demo" }).last().click();
    await expect(page.getByRole("status")).toContainText("Thank you, Test");
    await expect(page.getByRole("status")).toContainText("nothing was sent yet");
  });

  test("the live demo plays to the teacher's approval", async ({ page }) => {
    await page.goto("/#live-demo");
    const demo = page.locator("#live-demo");
    await demo.getByRole("button", { name: "Teacher approves" }).click();
    await demo.getByRole("button", { name: "Approve", exact: true }).click();
    await expect(demo).toContainText("Approved by Ms. Meena");
    await expect(demo).toContainText("4 / 5");
    // Finished: the main button now replays from step 1.
    await demo.getByRole("button", { name: "Replay", exact: true }).click();
    await expect(demo.getByRole("button", { name: /Photo of the page/ })).toHaveAttribute("aria-current", "step");
    await expect(demo).toContainText("Waiting for the teacher");
  });

  test("answer key: each sample answer is marked right or wrong against the key, with a note", async ({ page }) => {
    await page.goto("/#answer-key");
    const table = page.getByRole("table", { name: "Sample: student's answers compared with the answer key" });
    await expect(table.getByRole("row")).toHaveCount(6);
    await expect(table.getByRole("row", { name: /Q3/ })).toContainText("Wrong");
    await expect(table.getByRole("row", { name: /Q3/ })).toContainText("subtract 7, don't add");
    await expect(table.getByRole("row", { name: /Q1/ })).toContainText("Right");
    await expect(page.locator("#answer-key").getByText("Sample", { exact: true })).toBeVisible();
  });

  test("reports: every sample chart says Sample and has its numbers as text", async ({ page }) => {
    await page.goto("/");
    const reports = page.getByRole("region", { name: /See where a class is stuck/ });
    const charts = reports.getByRole("figure");
    await expect(charts).toHaveCount(3);
    for (const chart of await charts.all()) await expect(chart.getByText("Sample", { exact: true })).toBeVisible();
    await expect(reports).toContainText("Mon 82%");
  });

  test("placeholder figures and quotes are labelled, never shown as real", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("Placeholder", { exact: true }).first()).toBeVisible();
    expect(await page.getByText("Placeholder", { exact: true }).count()).toBeGreaterThanOrEqual(5);
    // Every sample picture (made from demo data) carries a visible "Sample" tag.
    // Home: the hero's drawn sample sheet is tagged.
    await expect(page.locator("#hero-title").locator("xpath=ancestor::section").getByText("Sample", { exact: true })).toBeVisible();
    for (const path of ["/for-schools", "/for-coaching"]) {
      await page.goto(path);
      const figures = page.locator("main figure:has(img)");
      expect(await figures.count()).toBeGreaterThanOrEqual(1);
      for (const f of await figures.all()) await expect(f.getByText("Sample", { exact: true })).toBeAttached();
    }
  });

  for (const path of PAGES) {
    test(`${path} loads and passes the accessibility check`, async ({ page }) => {
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      // Open every FAQ answer so it is checked too.
      for (const d of await page.locator("details").all()) await d.evaluate((el) => el.setAttribute("open", ""));
      await expectAccessible(page);
    });
  }

  test("the whole site works in Hindi", async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "locale", value: "hi", url: baseURL! }]);
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("lang", "hi");
      expect(await page.locator("main").innerText()).toMatch(/[\u0900-\u097F]/);
    }
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("टीचर का समय बचे");
  });

  test("language switch changes the page to Hindi and back", async ({ page, isMobile }) => {
    await page.goto("/about");
    const footer = page.getByRole("contentinfo");
    await footer.getByRole("button", { name: "हिन्दी" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("टीचर");
    await footer.getByRole("button", { name: "English" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("teachers should teach");
    void isMobile;
  });

  test("sitemap lists only public pages; robots keeps the app out", async ({ request }) => {
    const sitemap = await (await request.get("/sitemap.xml")).text();
    for (const p of PAGES) expect(sitemap).toContain(`${p === "/" ? "" : p}</loc>`);
    expect(sitemap).not.toContain("/parent");
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Disallow: /parent");
  });

  test("theme: dark by default, a keyboard switch to light, remembered, accessible in both", async ({ page }) => {
    await page.goto("/");
    const html = page.locator("html");
    await expect(html).not.toHaveAttribute("data-site-theme", "light");
    await expectAccessible(page);
    const toLight = page.getByRole("button", { name: "Switch to light theme" });
    await toLight.focus();
    await page.keyboard.press("Enter");
    await expect(html).toHaveAttribute("data-site-theme", "light");
    await expect(page.getByRole("button", { name: "Switch to dark theme" })).toBeFocused();
    await expectAccessible(page);
    // Remembered on the next page, set in <head> before the first paint (no dark flash).
    await page.goto("/pricing");
    await expect(html).toHaveAttribute("data-site-theme", "light");
    await expect(page.locator(".site")).toHaveCSS("background-color", "rgb(244, 242, 234)");
    // And back to dark.
    await page.getByRole("button", { name: "Switch to dark theme" }).click();
    await expect(html).not.toHaveAttribute("data-site-theme", "light");
    await expect(page.locator(".site")).toHaveCSS("background-color", "rgb(7, 13, 27)");
    // The logged-in app never takes the website theme.
    await page.goto("/sign-in");
    await expect(page.locator(".site")).toHaveCount(0);
  });

  test("engine: Homework and Tests tabs work with the keyboard; Tests shows the locked teacher step", async ({ page }) => {
    await page.goto("/#engine");
    const tabs = page.getByRole("tablist", { name: "Choose the kind of checking" });
    const homework = tabs.getByRole("tab", { name: "Daily homework" });
    await expect(homework).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText("Teacher approves", { exact: true })).toHaveCount(0);
    await homework.focus();
    await page.keyboard.press("ArrowRight");
    const tests = tabs.getByRole("tab", { name: "Tests" });
    await expect(tests).toHaveAttribute("aria-selected", "true");
    await expect(tests).toBeFocused();
    await expect(page.getByRole("tabpanel")).toContainText("Teacher approves");
    await expect(page.getByRole("tabpanel")).toContainText("Nothing reaches parents before this step.");
  });
});
