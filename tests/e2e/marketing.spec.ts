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
  });

  test("placeholder figures and quotes are labelled, never shown as real", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("Placeholder", { exact: true }).first()).toBeVisible();
    expect(await page.getByText("Placeholder", { exact: true }).count()).toBeGreaterThanOrEqual(5);
    // Every sample picture (made from demo data) carries a visible "Sample" tag.
    for (const path of ["/", "/for-schools", "/for-coaching"]) {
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
});
