import { expect, test } from "@playwright/test";
import { expectAccessible, settle } from "./helpers";

test.describe("start page", () => {
  test("shows the three demo roles and passes the accessibility check", async ({ page }) => {
    await page.goto("/sign-in");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("button", { name: /I am a parent/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /I am a teacher/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /I run the school account/ })).toBeVisible();
    await expectAccessible(page);
  });
});

test.describe("parent", () => {
  test("home shows the linked child and calm updates", async ({ page }) => {
    await page.goto("/parent");
    await expect(page.getByText("Aarav Gupta")).toBeVisible();
    await expect(page.getByText(/Class 8 B/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "What's new" })).toBeVisible();
    await settle(page);
    await expectAccessible(page);
  });

  test("can switch between two children", async ({ page }) => {
    await page.goto("/parent");
    await page.getByRole("button", { name: "Ira" }).click();
    await expect(page.getByText("Ira Gupta")).toBeVisible();
    await expect(page.getByText(/Class 6 A/)).toBeVisible();
  });
});

test.describe("teacher", () => {
  test("Today shows the work waiting and the classes", async ({ page }) => {
    await page.goto("/teacher");
    await expect(page.getByRole("heading", { name: "Namaste, Meena" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "My classes" })).toBeVisible();
    await expect(page.getByText("Class teacher", { exact: true })).toBeVisible();
    await settle(page);
    await expectAccessible(page);
  });

  test("Live AI check says plainly when it is switched off (no key on the server)", async ({ page }) => {
    await page.goto("/teacher/ai-check");
    await expect(page.getByRole("heading", { name: "Live AI check" })).toBeVisible();
    await expect(page.getByText("Live checking is switched off")).toBeVisible();
    await expect(page.getByRole("button", { name: "Check this copy" })).toHaveCount(0);
    await settle(page);
    await expectAccessible(page);
  });
});

test.describe("admin", () => {
  test("dashboard shows the join code and AI cost against the cap", async ({ page }) => {
    await page.goto("/admin");
    await expect(page.getByText("SUNRSE")).toBeVisible();
    await expect(page.getByRole("progressbar", { name: "Monthly cap used" })).toBeVisible();
    await settle(page);
    await expectAccessible(page);
  });
});

test.describe("component gallery", () => {
  test("every component passes the accessibility check", async ({ page }) => {
    await page.goto("/styleguide");
    await expect(page.getByRole("heading", { name: "Copy viewer" })).toBeVisible();
    await page.waitForTimeout(800);
    await expectAccessible(page);
  });

  test("copy viewer zooms and hides marks", async ({ page }) => {
    await page.goto("/styleguide");
    const zoomIn = page.getByRole("button", { name: "Zoom in" });
    await zoomIn.scrollIntoViewIfNeeded();
    await zoomIn.click();
    await expect(page.getByText("130%")).toBeVisible();
    const marks = page.getByRole("button", { name: "Marks", exact: true });
    await expect(marks).toHaveAttribute("aria-pressed", "true");
    await marks.click();
    await expect(marks).toHaveAttribute("aria-pressed", "false");
  });
});

test.describe("Hindi", () => {
  test("the parent home renders fully in Hindi", async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "locale", value: "hi", url: baseURL! }]);
    await page.goto("/parent");
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");
    await expect(page.getByRole("heading", { name: "होम" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "नया क्या है" })).toBeVisible();
    await expect(page.getByText(/कक्षा 8 B/)).toBeVisible();
    await settle(page);
    await expectAccessible(page);
  });
});

test.describe("demo tools", () => {
  test("switch role, force an error state, and change the school colour", async ({ page }) => {
    await page.goto("/parent");
    await expect(page.getByText("Aarav Gupta")).toBeVisible();
    await page.getByRole("button", { name: "Open demo tools" }).click();
    const drawer = page.getByRole("dialog", { name: "Demo tools" });
    await expect(drawer).toBeVisible();

    await drawer.getByRole("radio", { name: "Maroon" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "maroon");

    await drawer.getByRole("radio", { name: "Teacher" }).click();
    await expect(page).toHaveURL(/\/teacher$/);

    await drawer.getByRole("radio", { name: "Error" }).click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("alert").filter({ hasText: "Something went wrong" }).first()).toBeVisible();

    await page.getByRole("button", { name: "Open demo tools" }).click();
    await page.getByRole("dialog").getByRole("radio", { name: "Normal" }).click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("heading", { name: "My classes" })).toBeVisible();
  });

  test("coaching mode uses batches", async ({ page }) => {
    await page.goto("/parent");
    await page.getByRole("button", { name: "Open demo tools" }).click();
    await page.getByRole("dialog").getByRole("radio", { name: "Coaching centre" }).click();
    await page.keyboard.press("Escape");
    await expect(page.getByText("Sunrise Study Centre").filter({ visible: true }).first()).toBeVisible();
    await expect(page.getByText(/Batch /).first()).toBeVisible();
  });
});
