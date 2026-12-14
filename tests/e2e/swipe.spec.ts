import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectAccessible, settle } from "./helpers";

// Swipe attendance: right = present, left = absent, double tap = late. Buttons and keys do the same.
const card = (page: Page) => page.locator('[aria-roledescription="student card"]');

/** A drag across the card: real touch on the phone project, the mouse on the laptop. */
async function swipe(page: Page, c: Locator, dx: number) {
  await c.scrollIntoViewIfNeeded();
  const box = (await c.boundingBox())!;
  const x = Math.round(box.x + box.width / 2);
  const y = Math.round(box.y + box.height / 2);
  if (test.info().project.name === "phone") {
    const cdp = await page.context().newCDPSession(page);
    const at = (px: number) => [{ x: px, y, id: 1 }];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(x) });
    for (let i = 1; i <= 8; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(x + Math.round((dx * i) / 8)) });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await cdp.detach();
    return;
  }
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx / 2, y, { steps: 5 });
  await page.mouse.move(x + dx, y, { steps: 5 });
  await page.mouse.up();
}

test.describe("swipe attendance", () => {
  test("swipe right, swipe left, double tap, undo, then save once", async ({ page }) => {
    await page.goto("/teacher/attendance");
    await expect(page.getByRole("heading", { name: "Class 8 B" })).toBeVisible();
    await expect(page.getByText("1 of 8")).toBeVisible();
    await settle(page);
    await expectAccessible(page);

    await expect(card(page)).toHaveAccessibleName(/^Roll 1, Aarav Gupta/);
    await swipe(page, card(page), 160); // Aarav: present
    await expect(card(page)).toHaveAccessibleName(/^Roll 2,/);
    await swipe(page, card(page), -160); // roll 2: absent
    await expect(card(page)).toHaveAccessibleName(/^Roll 3,/);
    await card(page).scrollIntoViewIfNeeded();
    if (test.info().project.name === "phone") {
      await card(page).tap(); // two quick taps = late
      await card(page).tap();
    } else await card(page).dblclick(); // roll 3: late
    await expect(card(page)).toHaveAccessibleName(/^Roll 4,/);
    await expect(page.getByText("1 present · 1 absent · 1 late · 5 not marked")).toBeVisible();

    // A short drag springs back and marks nothing.
    await swipe(page, card(page), 40);
    await expect(card(page)).toHaveAccessibleName(/^Roll 4,/);

    // Undo brings roll 3 back.
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(card(page)).toHaveAccessibleName(/^Roll 3,/);
    await page.getByRole("button", { name: "Late", exact: true }).click();

    await page.getByRole("button", { name: "Mark the other 5 present" }).click();
    await expect(page.getByText(/Everyone is marked/)).toBeVisible();
    await expect(page.getByRole("button", { name: /^Roll 2 .* Absent$/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Roll 3 .* Late$/ })).toBeVisible();
    await page.getByRole("button", { name: "Save attendance" }).click();
    await expect(page.getByRole("heading", { name: "Attendance saved for 8 B" })).toBeVisible();
    await expect(page.getByText(/1 child is absent/)).toBeVisible();
  });

  test("keyboard: arrow keys mark without a mouse", async ({ page }) => {
    await page.goto("/teacher/attendance");
    await card(page).focus();
    await page.keyboard.press("ArrowRight");
    await expect(card(page)).toHaveAccessibleName(/^Roll 2,/);
    await expect(card(page)).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(card(page)).toHaveAccessibleName(/^Roll 3,/);
    await page.keyboard.press("ArrowDown");
    await expect(page.getByText("1 present · 1 absent · 1 late · 5 not marked")).toBeVisible();
  });

  test("class 12 subject period, and the choice of list stays", async ({ page }) => {
    await page.goto("/teacher/attendance");
    await page.getByRole("button", { name: "12 A", exact: true }).click();
    await expect(page.getByRole("heading", { name: "12 A · Maths" })).toBeVisible();
    await swipe(page, card(page), -160);
    await page.getByRole("button", { name: "Mark the other 7 present" }).click();
    await expect(page.getByText(/only if the child came to school but missed this class/)).toBeVisible();
    await page.getByRole("button", { name: "Save attendance" }).click();
    await expect(page.getByRole("heading", { name: "Attendance saved for 12 A · Maths" })).toBeVisible();

    // 8 B has the whole-day register and the Maths period.
    await page.goto("/teacher/attendance?group=g-8b");
    await page.getByRole("button", { name: "Maths", exact: true }).click();
    await expect(page.getByRole("heading", { name: "8 B · Maths" })).toBeVisible();
    await page.getByRole("radio", { name: "List" }).click();
    await page.reload();
    await expect(page.getByRole("button", { name: "Mark all present" })).toBeVisible();
  });
});
