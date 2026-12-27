import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, settle } from "./helpers";

async function joinAsParent(page: Page, admissionNo: string) {
  await page.goto("/join");
  await page.getByLabel("School code").fill("SUNRSE");
  await page.getByLabel("Child's admission number").fill(admissionNo);
  await page.getByLabel("Your name").fill("Pooja Sen");
  await page.getByLabel("Your mobile number").fill("98111 22334");
  await page.getByRole("button", { name: "Send code" }).click();
  await page.getByLabel("6-digit code 1/6").fill("123456");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page
    .getByLabel("I am the child's parent or guardian and I agree.")
    .check();
  await page.getByRole("button", { name: "Send request to school" }).click();
  await expect(
    page.getByRole("heading", { name: "Request sent" }),
  ).toBeVisible();
}

test.describe("admin journeys", () => {
  test("CSV import: bad rows are shown, good rows imported; then a parent of a new student is approved", async ({
    page,
  }) => {
    await page.goto("/admin/students/import");
    await page.getByRole("button", { name: "Try a sample file" }).click();
    await expect(page.getByText(/We checked/)).toBeVisible();
    await settle(page);
    await expect(
      page.getByRole("button", { name: "Import 4 students" }),
    ).toBeEnabled();
    await expect(
      page.getByRole("cell", { name: "Name missing" }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("cell", { name: "Same admission number twice in the file" })
        .first(),
    ).toBeVisible();
    await expect(
      page.getByRole("cell", { name: "Already in the system, skipped" }),
    ).toBeVisible();
    await expectAccessible(page);

    // The error list downloads as a CSV.
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download error list" }).click();
    expect((await download).suggestedFilename()).toBe("import-problems.csv");

    // Creating the missing class makes one more row good.
    await page.getByLabel("Create these classes").check();
    await expect(
      page.getByRole("button", { name: "Import 5 students" }),
    ).toBeEnabled();
    await page.getByRole("button", { name: "Import 5 students" }).click();
    await expect(
      page.getByRole("heading", { name: "5 students imported" }),
    ).toBeVisible();
    await expect(page.getByText("1 new class created.")).toBeVisible();

    await page.getByRole("link", { name: "See students" }).click();
    await page.getByLabel("Search").fill("Riya Sen");
    await expect(
      page.getByRole("rowheader", { name: /Riya Sen/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("row", { name: /Riya Sen/ }).getByText("Not joined"),
    ).toBeVisible();

    // A parent joins for the new student; the admin approves.
    await joinAsParent(page, "N-501");
    await page.goto("/admin/requests");
    const card = page.getByRole("listitem").filter({ hasText: "Pooja Sen" });
    await expect(card.getByText("Number matches")).toBeVisible();
    await expectAccessible(page);
    await card.getByRole("button", { name: "Approve" }).click();
    await expect(
      page.getByText("Pooja Sen can now see their child's updates."),
    ).toBeVisible();

    await page.goto("/admin/students");
    await page.getByLabel("Search").fill("Riya Sen");
    await expect(
      page.getByRole("row", { name: /Riya Sen/ }).getByText("Parent joined"),
    ).toBeVisible();

    // Everything above is in the read-only audit log.
    await page.goto("/admin/audit");
    await expect(page.getByText("approved a parent").first()).toBeVisible();
    await expect(page.getByText("imported students").first()).toBeVisible();
    await settle(page);
    await expectAccessible(page);
  });

  test("dashboard: needs-you items, join code and the printable parent letter", async ({
    page,
  }) => {
    await page.goto("/admin");
    await expect(
      page.getByRole("link", { name: /parent requests waiting/ }),
    ).toBeVisible();
    await settle(page);
    await expectAccessible(page);
    await page.getByRole("link", { name: "Print parent letter" }).click();
    await expect(
      page.getByRole("heading", { name: "Join our school app" }),
    ).toBeVisible();
    await expect(page.getByText("SUNRSE")).toBeVisible();
    await expectAccessible(page);
  });

  test("teachers: give a class, see who it replaces, invite a teacher", async ({
    page,
  }) => {
    await page.goto("/admin/teachers");
    const meena = page
      .getByRole("listitem")
      .filter({ has: page.getByRole("heading", { name: "Ms Meena Verma" }) });
    await expect(meena.getByText("Class teacher, 8 B")).toBeVisible();
    await settle(page);
    await expectAccessible(page);
    await meena.getByRole("button", { name: "Give a class" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Class").selectOption({ label: "9 B" });
    await dialog.getByLabel("Subject").selectOption({ label: "Maths" });
    await expect(dialog.getByRole("status")).toContainText("teaches this now");
    await dialog.getByRole("button", { name: "Give class" }).click();
    await expect(
      page.getByText("Meena Verma now teaches 9 B Maths"),
    ).toBeVisible();
    await expect(meena.getByText("9 B · Maths")).toBeVisible();

    await page.getByRole("button", { name: "Invite teacher" }).click();
    await page.getByRole("dialog").getByLabel("Full name").fill("Nisha Rao");
    await page.getByRole("dialog").getByLabel("Mobile number").fill("12345");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Send invite" })
      .click();
    await expect(
      page.getByText("Please type a 10-digit mobile number."),
    ).toBeVisible();
    await page
      .getByRole("dialog")
      .getByLabel("Mobile number")
      .fill("98765 00011");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Send invite" })
      .click();
    await expect(page.getByText("Invite sent to Nisha Rao")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Ms Nisha Rao" }),
    ).toBeVisible();
  });

  test("classes: set a class teacher and add a section", async ({ page }) => {
    await page.goto("/admin/groups");
    await expect(
      page.getByRole("heading", { name: "Classes and sections" }),
    ).toBeVisible();
    await settle(page);
    await expectAccessible(page);
    await page.getByRole("button", { name: "Add section" }).click();
    await page
      .getByRole("dialog")
      .getByLabel("Class", { exact: true })
      .selectOption({ label: "Class 8" });
    await page.getByRole("dialog").getByLabel("Section name").fill("8-c");
    await page.getByRole("dialog").getByRole("button", { name: "Add" }).click();
    await expect(page.getByText("8 C added")).toBeVisible();
    const card = page
      .getByRole("listitem")
      .filter({ has: page.getByRole("heading", { name: "8 C" }) });
    await expect(
      card.getByText("Nobody approves parents for this one yet."),
    ).toBeVisible();
    await card
      .getByLabel("Class teacher")
      .selectOption({ label: "Ms Meena Verma" });
    await expect(page.getByText("Saved for 8 C")).toBeVisible();
  });

  test("branding: colour and name change the whole app", async ({ page }) => {
    await page.goto("/admin/branding");
    await expect(page.getByRole("heading", { name: "Preview" })).toBeVisible();
    await settle(page);
    await expectAccessible(page);
    await page.getByRole("radio", { name: "Maroon" }).click();
    await page
      .getByRole("textbox", { name: "Name", exact: true })
      .fill("Sunrise Vidya Mandir");
    await page.getByRole("button", { name: "Save branding" }).click();
    await expect(
      page.getByText("Branding saved. Everyone now sees the new look."),
    ).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "maroon");
    await page.goto("/parent");
    await expect(
      page.getByText("Sunrise Vidya Mandir").filter({ visible: true }).first(),
    ).toBeVisible();
  });

  test("alert rules: saved, explained in plain words, and kept in the log", async ({
    page,
  }) => {
    await page.goto("/admin/notifications");
    await expect(
      page.getByRole("heading", { name: "Quiet hours" }),
    ).toBeVisible();
    await settle(page);
    await expectAccessible(page);
    await page
      .getByRole("button", {
        name: "Increase Most “not done” alerts per child per week",
      })
      .click();
    await expect(
      page.getByText(/At most 4 such alerts a week per child/),
    ).toBeVisible();
    await page.getByRole("button", { name: "Save settings" }).click();
    await expect(page.getByText("Alert settings saved")).toBeVisible();
    await page.reload();
    await expect(
      page.getByText(/At most 4 such alerts a week per child/),
    ).toBeVisible();
    await page.goto("/admin/audit");
    await expect(page.getByText("changed alert rules").first()).toBeVisible();
  });

  test("reports: parents joined, homework done and AI cost against the cap", async ({
    page,
  }) => {
    await page.goto("/admin/reports");
    await expect(
      page.getByRole("heading", { name: "AI cost by month" }),
    ).toBeVisible();
    await expect(
      page.getByRole("progressbar", { name: "8 B" }).first(),
    ).toBeVisible();
    await settle(page);
    await expectAccessible(page);
  });

  test("admin screens render in Hindi", async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "locale", value: "hi", url: baseURL! }]);
    for (const [path, heading] of [
      ["/admin", "आपकी ज़रूरत है"],
      ["/admin/students", "बच्चे"],
      ["/admin/teachers", "शिक्षक"],
      ["/admin/reports", "हर महीने का AI खर्च"],
      ["/admin/audit", "ऑडिट लॉग"],
    ] as const) {
      await page.goto(path);
      await expect(
        page.getByRole("heading", { name: heading }).first(),
      ).toBeVisible();
    }
    await settle(page);
    await expectAccessible(page);
  });
});
