import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, settle } from "./helpers";

/** Put a generated photo into the gallery picker (sharp, or blurred to fail the quality gate). */
async function pickPhoto(page: Page, blur: boolean) {
  await page.evaluate(async (blur) => {
    const c = document.createElement("canvas");
    c.width = 900;
    c.height = 1200;
    const g = c.getContext("2d")!;
    g.fillStyle = "#fafafa";
    g.fillRect(0, 0, 900, 1200);
    g.filter = blur ? "blur(8px)" : "none";
    g.fillStyle = "#123";
    g.font = "48px serif";
    for (let i = 0; i < 18; i++) g.fillText(`2x + 5 = 11  so  x = 3   ${i}`, 40, 80 + i * 62);
    const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), "image/jpeg", 0.9));
    const input = document.querySelectorAll<HTMLInputElement>("input[type=file]")[1];
    const dt = new DataTransfer();
    dt.items.add(new File([blob], "page.jpg", { type: "image/jpeg" }));
    input.files = dt.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, blur);
}

test.describe("sign-in and join", () => {
  test("sign in with phone and a code opens the parent app", async ({ page }) => {
    await page.goto("/sign-in");
    await expectAccessible(page);
    await page.getByLabel("Mobile number").fill("98111 22233");
    await page.getByRole("button", { name: "Send code" }).click();
    await expect(page.getByRole("heading", { name: "Enter the code" })).toBeVisible();
    await page.getByLabel("6-digit code 1/6").fill("000000");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("That code did not work");
    await page.getByLabel("6-digit code 1/6").fill("123456");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/parent$/);
    await expect(page.getByText("Aarav Gupta")).toBeVisible();
  });

  test("the demo role buttons open each app", async ({ page }) => {
    await page.goto("/sign-in");
    await page.getByRole("button", { name: /I am a teacher/ }).click();
    await expect(page).toHaveURL(/\/teacher$/);
  });

  test("a parent cannot join without ticking consent; then the request waits for the teacher", async ({ page }) => {
    await page.goto("/join");
    await page.getByLabel("School code").fill("WRONG");
    await page.getByLabel("Child's admission number").fill("S-1001");
    await page.getByLabel("Your name").fill("Ravi Kumar");
    await page.getByLabel("Your mobile number").fill("98765 43210");
    await page.getByRole("button", { name: "Send code" }).click();
    await expect(page.getByText("We could not find a school with this code")).toBeVisible();
    await page.getByLabel("School code").fill("SUNRSE");
    await page.getByRole("button", { name: "Send code" }).click();
    await expect(page.getByRole("heading", { name: "Check your phone" })).toBeVisible();
    await page.getByLabel("6-digit code 1/6").fill("123456");
    await page.getByRole("button", { name: "Next", exact: true }).click();

    await expect(page.getByRole("heading", { name: "How we use your child's data" })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole("button", { name: "Send request to school" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Please tick the box");
    await expect(page.getByRole("heading", { name: "Request sent" })).toHaveCount(0);

    await page.getByLabel("I am the child's parent or guardian and I agree.").check();
    await page.getByRole("button", { name: "Send request to school" }).click();
    await expect(page.getByRole("heading", { name: "Request sent" })).toBeVisible();
    await expect(page.getByText("Waiting for the class teacher")).toBeVisible();
    // Still pending after a refresh.
    await page.reload();
    await expect(page.getByRole("heading", { name: "Request sent" })).toBeVisible();
    await page.getByRole("button", { name: "Teacher approves" }).click();
    await expect(page.getByRole("heading", { name: "You are in" })).toBeVisible();
  });
});

test.describe("parent upload to result", () => {
  test("a blurry photo is refused; a clear one is checked and gives feedback", async ({ page }) => {
    await page.goto("/parent/homework");
    await page.getByRole("link", { name: "Upload photo" }).first().click();
    await expect(page.getByRole("heading", { name: "Photo of the page" })).toBeVisible();
    await settle(page);
    await expectAccessible(page);

    await pickPhoto(page, true);
    await expect(page.getByRole("main").getByRole("alert")).toContainText("This photo is too blurry");
    await expect(page.getByRole("main").getByRole("alert")).toContainText("We did not send it for checking");
    await expect(page.getByRole("button", { name: "Next", exact: true })).toBeDisabled();

    await pickPhoto(page, false);
    await expect(page.getByText("Clear photo, 1 page. Ready to submit.")).toBeVisible();
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.getByRole("button", { name: "Submit 1 page" }).click();
    await expect(page.getByRole("heading", { name: /AI is reading/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Checked with AI help|Sent to the teacher/ })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole("button", { name: "Done" }).click();
    await expect(page).toHaveURL(/\/parent\/homework$/);
  });
});

test.describe("marks and checked copy", () => {
  test("only approved tests are listed; the copy shows where marks were lost", async ({ page }) => {
    await page.goto("/parent/marks");
    await expect(page.getByRole("heading", { name: "All tests" })).toBeVisible();
    await expect(page.getByText("Unit test 3")).toHaveCount(0); // still with the teacher
    await settle(page);
    await expectAccessible(page);
    await page.getByRole("link", { name: /Unit test 2: Linear equations/ }).click();
    await expect(page.getByRole("heading", { name: "Where marks were lost" })).toBeVisible();
    await expect(page.getByText(/Approved by Ms Meena Verma/)).toBeVisible();
    await settle(page);
    await expectAccessible(page);
    await page.getByRole("button", { name: "Ask about this mark" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("a copy still in review is not shown, even by its address", async ({ page }) => {
    await page.goto("/parent/marks/copy-test-8b-maths-3-1");
    await expect(page.getByRole("heading", { name: "This copy is not available" }).first()).toBeVisible();
  });
});

test.describe("every parent screen", () => {
  for (const path of ["/parent", "/parent/attendance", "/parent/homework", "/parent/remarks", "/parent/sports", "/parent/meetings", "/parent/alerts", "/parent/settings"]) {
    test(`${path} loads and passes the accessibility check`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await settle(page);
      await expectAccessible(page);
    });
  }

  test("a meeting request appears in the list as waiting", async ({ page }) => {
    await page.goto("/parent/meetings");
    await page.getByRole("button", { name: "Homework", exact: true }).click();
    await page.getByLabel("Anything to add (optional)").fill("Homework takes very long");
    await page.getByRole("button", { name: "Send request" }).click();
    await expect(page.getByText("Homework: Homework takes very long")).toBeVisible();
  });

  test("a leave note can be sent", async ({ page }) => {
    await page.goto("/parent/attendance");
    await page.getByRole("button", { name: "Send a leave note" }).click();
    await page.getByLabel("Reason").fill("Family function");
    await page.getByRole("button", { name: "Send note" }).click();
    await expect(page.getByText(/Family function/)).toBeVisible();
  });

  test("withdrawing consent asks first", async ({ page }) => {
    await page.goto("/parent/settings");
    await page.getByRole("button", { name: "Withdraw consent" }).click();
    await expect(page.getByRole("dialog")).toContainText("You will stop getting");
    await page.getByRole("button", { name: "Yes, withdraw" }).click();
    await expect(page.getByText(/Consent withdrawn on/)).toBeVisible();
  });
});

test.describe("Hindi", () => {
  test("parent screens, sign-in and join render in Hindi", async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "locale", value: "hi", url: baseURL! }]);
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    for (const [path, heading] of [
      ["/sign-in", "साइन इन करें"],
      ["/join", "अपने बच्चे के स्कूल से जुड़ें"],
      ["/parent/homework", "होमवर्क"],
      ["/parent/marks", "अंक"],
      ["/parent/attendance", "हाज़िरी"],
      ["/parent/settings", "सेटिंग"],
    ] as const) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    }
    expect(errors.filter((e) => /MISSING_MESSAGE|FORMATTING_ERROR/.test(e))).toEqual([]);
  });
});
