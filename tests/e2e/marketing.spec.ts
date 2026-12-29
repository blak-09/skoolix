import { expect, test } from "@playwright/test";
import { expectAccessible } from "./helpers";

const PAGES = ["/", "/product", "/for-schools", "/for-coaching", "/security", "/pricing", "/about", "/request-demo", "/contact", "/privacy", "/terms"];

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
    await expect(page).toHaveURL(/\/request-demo$/);

  const form=page.locator("form").filter({has:page.locator('[name="org"]')});
  for(const [key,value] of Object.entries({name:"Synthetic Contact",org:"Example Academy",city:"Mumbai",email:isMobile ? "mobile@example.invalid" : "desk@example.invalid",phone:isMobile ? "9876543211" : "9876543210",requirements:"Review homework"}))
    await form.locator('[name="'+key+'"]').fill(value);
  await form.locator('[name="role"]').selectOption("owner");
  await form.locator('[name="students"]').selectOption("100to300");
  await form.locator('[name="state"]').fill("Maharashtra");
  await form.locator('[name="features"]').first().check();
  await form.locator('[name="orgType"][value="school"]').check();
  await form.locator('[name="consent"]').check();
  await form.locator("button[type=submit]").click();
  await expect(page.getByText("Request received")).toBeVisible();

    await expect(page.getByText(/[a-f0-9]{8}-[a-f0-9]{4}-/i)).toBeVisible();
  });

  test("public sign-in redirects to the account form", async ({page}) => {
    await page.goto("/sign-in");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.locator('input[type=password]').first()).toBeVisible();
    await expect(page.getByTestId("dev-code")).toHaveCount(0);
    await page.goto("/");
    await expect(page.locator('img[src*="samples"], #live-demo')).toHaveCount(0);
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
    await expect(page.getByRole("tabpanel").getByText("Teacher approves", { exact: true })).toBeVisible();
    await homework.focus();
    await page.keyboard.press("ArrowRight");
    const tests = tabs.getByRole("tab", { name: "Tests" });
    await expect(tests).toHaveAttribute("aria-selected", "true");
    await expect(tests).toBeFocused();
    await expect(page.getByRole("tabpanel")).toContainText("Teacher approves");
    await expect(page.getByRole("tabpanel")).toContainText("Nothing reaches parents before this step.");
  });
});
