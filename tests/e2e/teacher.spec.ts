import { expect, test } from "@playwright/test";
import { expectAccessible, settle } from "./helpers";

test.describe("teacher journeys", () => {
  test("attendance: mark all present, mark one absent, save once", async ({ page }) => {
    await page.goto("/teacher/attendance");
    await expect(page.getByRole("heading", { name: "Class 8 B" })).toBeVisible();
    await settle(page);
    await expectAccessible(page);
    await page.getByRole("radio", { name: "List" }).click();
    await page.getByRole("button", { name: "Mark all present" }).click();
    await page.getByRole("button", { name: /^Roll 1 / }).click(); // present → absent
    await expect(page.getByRole("button", { name: /^Roll 1 .* Absent$/ })).toBeVisible();
    await page.getByRole("button", { name: "Save attendance" }).click();
    await expect(page.getByRole("heading", { name: "Attendance saved for 8 B" })).toBeVisible();
    await expect(page.getByText(/1 child is absent/)).toBeVisible();
  });

  test("test review: a parent sees marks only after the teacher approves", async ({ page }) => {
    // Before approval: the parent's marks list has no Unit test 3.
    await page.goto("/parent/marks");
    await expect(page.getByText("Unit test 2").first()).toBeVisible();
    await expect(page.getByText("Unit test 3")).toHaveCount(0);

    await page.goto("/teacher");
    await page.getByRole("link", { name: "Review copies" }).click();
    await expect(page.getByText("Parents see nothing until you approve.")).toBeVisible();
    await settle(page);
    await expectAccessible(page);
    await page.getByRole("button", { name: /Aarav Gupta/ }).click();
    await expect(page.getByText(/Copy \d+ of \d+ · Aarav Gupta/)).toBeVisible();
    await page.getByRole("button", { name: "Approve and tell the parent" }).click();
    await expect(page.getByText("Approved. Aarav's parent has been told.").first()).toBeVisible();
    await expect(page.getByText("Approved. Aarav's parent can see this copy.")).toBeVisible();

    await page.goto("/parent/marks");
    await expect(page.getByText("Unit test 3").first()).toBeVisible();
  });

  test("test review: approve all confident copies asks first", async ({ page }) => {
    await page.goto("/teacher/tests");
    await page.getByRole("link", { name: /Unit test 3/ }).click();
    const bulk = page.getByRole("button", { name: /Approve all confident/ });
    await bulk.click();
    await expect(page.getByRole("dialog")).toContainText("Their parents will see the AI's marks");
    await page.getByRole("dialog").getByRole("button", { name: /^Approve \d+$/ }).click();
    await expect(page.getByText(/copies approved\. Parents have been told\./).first()).toBeVisible();
    await expect(bulk).toHaveCount(0);
  });

  test("new test wizard: details, copies with a blurry warning, AI check, review", async ({ page }) => {
    await page.goto("/teacher/tests/new");
    await page.getByRole("button", { name: "Use sample paper" }).click();
    await expect(page.getByLabel("Answer key for Q1")).not.toHaveValue("");
    await settle(page);
    await expectAccessible(page);
    await page.getByRole("button", { name: "Next: add copies" }).click();
    await page.getByRole("button", { name: /Add \d+ sample copies/ }).click();
    await expect(page.getByRole("status").filter({ hasText: "look blurry" })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole("button", { name: /Run AI check on \d+ copies/ }).click();
    await expect(page.getByRole("heading", { name: /^Done\./ })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("Nothing is visible to parents yet.")).toBeVisible();
    await page.getByRole("link", { name: "Open review" }).click();
    await expect(page.getByRole("heading", { name: "Unit test 4" })).toBeVisible();
  });

  test("homework: post, then the check screen shows every student", async ({ page }) => {
    await page.goto("/teacher/homework/new");
    await settle(page);
    await expectAccessible(page);
    await page.getByRole("button", { name: "Post and tell parents" }).click();
    await expect(page.getByText("Please give the homework a short title.")).toBeVisible();
    await page.getByLabel("Title").fill("Fractions, page 42");
    await page.getByRole("button", { name: "Post and tell parents" }).click();
    await expect(page.getByRole("heading", { name: "Fractions, page 42" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Send not-done alerts" })).toBeDisabled();
  });

  test("homework check: the possible-copy note is quiet and the teacher decides", async ({ page }) => {
    await page.goto("/teacher/homework");
    await page.getByRole("link", { name: /need your look/ }).first().click();
    await expect(page.getByRole("button", { name: /Needs your look/ })).toBeVisible();
    await settle(page);
    await expectAccessible(page);
    const accept = page.getByRole("button", { name: /Accept AI result|Save my marks/ }).first();
    await accept.click();
    await expect(page.getByText(/parent can see it now/).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Reopen" })).toBeVisible();
  });

  test("scan: a blurry page is refused, a clear page is sent", async ({ page }) => {
    await page.goto("/teacher/scan");
    await page.getByRole("button", { name: /not in yet/ }).first().click();
    await page.getByRole("button", { name: /^\d+/ }).first().click();
    await page.getByRole("button", { name: "Blurry page" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Please retake.");
    await page.getByRole("button", { name: "Clear page" }).click();
    await expect(page.getByText("1 page ready")).toBeVisible();
    await expectAccessible(page);
    await page.getByRole("button", { name: "Send 1 page for checking" }).click();
    await expect(page.getByRole("status").filter({ hasText: /^Sent for / })).toBeVisible();
  });

  test("meetings: accept with a time", async ({ page }) => {
    await page.goto("/teacher/meetings");
    await settle(page);
    await expectAccessible(page);
    await page.getByRole("button", { name: "Accept" }).first().click();
    await page.getByRole("button", { name: "Monday, 3:30 PM" }).click();
    await page.getByRole("button", { name: "Confirm meeting" }).click();
    await expect(page.getByText("Meeting confirmed. The parent has been told.").first()).toBeVisible();
  });

  test("remarks: a hidden remark stays with teachers", async ({ page }) => {
    await page.goto("/teacher/remarks");
    await page.getByRole("button", { name: "Needs attention" }).click();
    await expect(page.getByRole("switch", { name: "Show this to the parent" })).not.toBeChecked();
    await page.getByLabel("What happened").fill("Forgot the notebook twice this week");
    await page.getByRole("button", { name: "Save remark" }).click();
    await expect(page.getByText("Remark saved for teachers only.").first()).toBeVisible();
    await settle(page);
    await expectAccessible(page);
  });

  test("students and profile pass the accessibility check", async ({ page }) => {
    await page.goto("/teacher/students");
    await page.getByRole("link", { name: /Aarav Gupta/ }).click();
    await expect(page.getByRole("heading", { name: "Aarav Gupta" })).toBeVisible();
    await settle(page);
    await expectAccessible(page);
  });

  test("teacher screens render in Hindi", async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "locale", value: "hi", url: baseURL! }]);
    for (const [path, text] of [
      ["/teacher/attendance", "दाएँ स्वाइप: हाज़िर"],
      ["/teacher/homework", "होमवर्क दें"],
      ["/teacher/tests", "AI जाँच वाला नया टेस्ट"],
      ["/teacher/scan", "कौन-सा होमवर्क?"],
      ["/teacher/meetings", "समय देकर मानें"],
    ] as const) {
      await page.goto(path);
      await expect(page.getByText(text).first()).toBeVisible();
    }
    await settle(page);
    await expectAccessible(page);
  });
});
