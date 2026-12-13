import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test.describe.configure({ mode: "serial" });

/**
 * The whole parent journey: join with the code, privacy notice first, the class
 * teacher approves, and only then does the parent see the child.
 */
test("parent joins, consents, gets approved, then sees only their child", async ({ page }, info) => {
  const email = `e2e-${info.project.name}@parents.test`;
  await login(page, email);
  await page.goto("/join");
  await page.getByLabel("School code").fill("sunrse");
  await page.getByLabel("Child's admission number").fill("S-1002");
  await page.getByLabel("You are the child's").selectOption("mother");
  await page.getByLabel("Your name").fill("Test Parent");
  await page.getByRole("button", { name: "Next" }).click();

  // Consent first: the privacy notice is shown, and the request cannot be sent without the tick.
  await expect(page).toHaveURL(/\/join\/consent/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Privacy notice");
  const accept = page.getByLabel(/I am the parent or guardian/);
  await expect(accept).not.toBeChecked();
  await accept.check();
  await page.getByRole("button", { name: "Accept and send request" }).click();
  await expect(page).toHaveURL(/\/join\/done/);

  // While waiting, the parent sees no child details.
  await page.goto("/parent");
  await expect(page.getByText("Waiting for approval")).toBeVisible();
  await expect(page.getByText("Diya Singh")).toHaveCount(0);

  // The class teacher approves.
  await login(page, "meena@sunrise.test");
  await page.goto("/teacher/parent-requests");
  const card = page.locator("li", { hasText: email });
  page.once("dialog", (d) => d.accept());
  await card.getByRole("button", { name: "Approve" }).click();
  await expect(card.getByText("Approved")).toBeVisible();

  // Now the parent sees Diya, and nobody else.
  await login(page, email);
  await page.goto("/parent");
  await expect(page.getByText("Diya Singh")).toBeVisible();
  await expect(page.getByText("Aarav Gupta")).toHaveCount(0);
  await expect(page.getByText("Kabir Khan")).toHaveCount(0);
});

test("wrong school code or admission number gives the same calm message", async ({ page }) => {
  await login(page, "asha@parents.test");
  await page.goto("/join");
  await page.getByLabel("School code").fill("SUNRSE");
  await page.getByLabel("Child's admission number").fill("S-9999");
  await page.getByLabel("You are the child's").selectOption("mother");
  await page.getByLabel("Your name").fill("Asha Gupta");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel(/I am the parent or guardian/).check();
  await page.getByRole("button", { name: "Accept and send request" }).click();
  await expect(page.getByText(/could not find this school code and admission number/)).toBeVisible();
});

test("each role is kept to its own area", async ({ page }) => {
  await login(page, "asha@parents.test");
  for (const path of ["/admin", "/teacher", "/platform"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "You do not have access to this page" })).toBeVisible();
  }
  await page.context().clearCookies();
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login/);
});

test("a wrong login code is refused", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("ravi@sunrise.test");
  await page.getByRole("button", { name: "Send me a code" }).click();
  await page.getByLabel("6-digit code").fill("000000");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "not right" })).toBeVisible();
});
