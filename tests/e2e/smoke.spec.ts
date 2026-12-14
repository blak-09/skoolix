import { expect, test } from "@playwright/test";

/**
 * Smoke test: the four things a visitor or pilot parent sees first.
 * Home, the live demo, the Hindi switch, and a checked copy in the parent app.
 */
test.describe("smoke", () => {
  test("home: the hero, sample images and no leftover placeholder text", async ({ page }) => {
    const res = await page.goto("/");
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // The hero's sample sheet has a full description and a visible "Sample" tag.
    const sheet = page.getByRole("img", { name: /^Sample: a handwritten Class 8 maths homework page being checked/ });
    await expect(sheet).toBeVisible();
    await expect(page.locator("#hero-title").locator("xpath=ancestor::section").getByText("Sample", { exact: true })).toBeVisible();
    // Text that used to leak onto the page.
    await expect(page.getByText("Keep the whole page inside the frame")).toHaveCount(0);
    await expect(page.getByText(/Placeholder Email and phone/i)).toHaveCount(0);
    expect(await page.locator("main").innerText()).not.toMatch(/\b(\d+)\. \1\. /);
  });

  test("live demo: 5 steps, play and pause, a Sample label and the approved result", async ({ page }) => {
    await page.goto("/#live-demo");
    const demo = page.locator("#live-demo");
    await expect(demo.getByText("Sample", { exact: true })).toBeVisible();
    const steps = demo.getByRole("listitem").filter({ has: page.getByRole("button") });
    await expect(steps).toHaveCount(5);
    const pause = demo.getByRole("button", { name: /pause/i });
    const play = demo.getByRole("button", { name: /play/i });
    await expect(pause.or(play)).toBeVisible();
    if (await pause.isVisible()) await pause.click();
    await expect(play).toBeVisible();
    await demo.getByRole("button", { name: "Teacher approves" }).click();
    await demo.getByRole("button", { name: "Approve", exact: true }).click();
    await expect(demo).toContainText("Approved by Ms. Meena");
    await expect(demo).toContainText("4 / 5");
  });

  test("Hindi switch: the page changes at once and the choice is remembered", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.getByRole("button", { name: "हिन्दी" }).first().click();
    await expect(page.locator("html")).toHaveAttribute("lang", "hi", { timeout: 10_000 });
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/[ऀ-ॿ]/);
    await page.goto("/pricing");
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/[ऀ-ॿ]/);
  });

  test("parent checked copy: skeleton, then marks within 10 seconds, in Hindi too", async ({ page, context }) => {
    await page.goto("/parent/marks/copy-test-8b-maths-1-1");
    await expect(page.getByText("Total", { exact: true })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Unit test 1");

    await context.addCookies([{ name: "locale", value: "hi", url: page.url() }]);
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("यूनिट टेस्ट 1", { timeout: 10_000 });
  });

  test("hero sheet: scrolling marks the page, and the five-step legend follows", async ({ page }) => {
    await page.goto("/");
    const legend = page.getByRole("list", { name: "How one homework page moves through Skoolix" });
    await expect(legend.getByRole("listitem")).toHaveCount(5);
    await expect(legend.locator('[aria-current="step"]')).toHaveText(/Notebook/i);
    const tall = page.locator("[class*='h-[200vh]']");
    const box = await tall.boundingBox();
    await page.evaluate((y) => window.scrollTo(0, y), Math.round((box?.y ?? 0) + (box?.height ?? 0)));
    await expect(legend.locator('[aria-current="step"]')).toHaveText(/Parent informed/i, { timeout: 10_000 });
  });

  test("hero sheet with less motion: the finished page at once, no tall scroll area", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto("/");
    await expect(page.locator("[class*='h-[200vh]']")).toHaveCount(0);
    await expect(page.getByRole("list", { name: "How one homework page moves through Skoolix" }).locator('[aria-current="step"]')).toHaveText(/Parent informed/i);
    await ctx.close();
  });

  test("less motion: the page is not redrawn from scratch, and a saved light theme stays", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    await ctx.addInitScript(() => localStorage.setItem("skoolix-site-theme", "light"));
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && /hydrat|did not match/i.test(m.text()) && errors.push(m.text()));
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.locator("html")).toHaveAttribute("data-site-theme", "light");
    await page.waitForTimeout(1000);
    await expect(page.locator("html")).toHaveAttribute("data-site-theme", "light");
    expect(errors).toEqual([]);
    await ctx.close();
  });
});

