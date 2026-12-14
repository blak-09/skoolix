import { expect, test } from "@playwright/test";

// Effects that cross from one role's screen to another's (the fake store is shared, like the real backend will be).
test.describe("cross-screen effects", () => {
  test("a child marked absent by the teacher shows up as a calm alert for the parent", async ({
    page,
  }) => {
    await page.goto("/teacher/attendance");
    await expect(
      page.getByRole("heading", { name: "Class 8 B" }),
    ).toBeVisible();
    await page.getByRole("radio", { name: "List" }).click();
    await page.getByRole("button", { name: "Mark all present" }).click();
    await page.getByRole("button", { name: /^Roll 1 / }).click(); // Aarav: present → absent
    await page.getByRole("button", { name: "Save attendance" }).click();
    await expect(
      page.getByRole("heading", { name: "Attendance saved for 8 B" }),
    ).toBeVisible();

    const today = await page.evaluate(() =>
      new Date().toLocaleDateString("en-GB", { timeZone: "Asia/Kolkata" }),
    );
    await page.goto("/parent/alerts");
    await expect(
      page.getByRole("link", {
        name: new RegExp(`^Aarav was marked absent on ${today}\\.`),
      }),
    ).toBeVisible();
  });
});
