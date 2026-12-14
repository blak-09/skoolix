/**
 * Make the website's sample pictures from the demo app (run with the app running:
 * npx tsx scripts/gen-samples.mts http://localhost:3000).
 * Everything in them is made-up demo data; the site shows each with a "Sample" tag.
 */
import { chromium, type Page } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3000";
const browser = await chromium.launch();

async function asRole(page: Page, role: "parent" | "teacher") {
  await page.goto(base + "/sign-in");
  await page.evaluate((r) => {
    localStorage.setItem("skoolix-demo-settings", JSON.stringify({ state: { role: r, orgType: "school", themeId: "skoolix", forced: "none", childId: "s-aarav" }, version: 1 }));
    localStorage.setItem("skoolix-install-dismissed", String(Date.now()));
  }, role);
}
const tidy = (page: Page) =>
  page.addStyleTag({ content: `button.fixed.right-0, nextjs-portal { display: none !important; } *, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }` });

// 1. The handwritten maths copy, with the marks drawn on it (live demo, step 4).
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(base + "/#live-demo");
  await page.getByRole("button", { name: /Marks for each question/ }).click();
  await tidy(page);
  await page.waitForTimeout(800);
  await page.locator("#live-demo .ring-line").first().screenshot({ path: "public/samples/maths-copy.jpg", type: "jpeg", quality: 82 });
  await page.close();
}

// 2. A parent's phone: the homework screen with a checked result.
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await asRole(page, "parent");
  await page.goto(base + "/parent/homework");
  await page.getByRole("heading", { level: 1 }).waitFor();
  await page.getByRole("button", { name: /^Checked/ }).click();
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1000);
  await tidy(page);
  await page.waitForTimeout(600);
  await page.screenshot({ path: "public/samples/parent-phone.jpg", type: "jpeg", quality: 82 });
  await page.close();
}

// 3. A teacher reviewing AI-suggested test marks.
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 });
  await asRole(page, "teacher");
  await page.goto(base + "/teacher");
  await page.getByRole("link", { name: "Review copies" }).click();
  await page.getByText("Parents see nothing until you approve.").waitFor();
  await page.getByRole("button", { name: /Aarav Gupta/ }).click();
  await page.getByText(/Copy \d+ of \d+ · Aarav Gupta/).waitFor();
  await tidy(page);
  await page.waitForTimeout(800);
  await page.screenshot({ path: "public/samples/teacher-review.jpg", type: "jpeg", quality: 80 });
  await page.close();
}

await browser.close();
console.log("done");
