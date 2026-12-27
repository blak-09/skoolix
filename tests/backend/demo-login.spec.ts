import { expect, test } from "@playwright/test";
import { samplePassword } from "../../src/app/(auth)/sign-in/sample-password";

for (const role of ["teacher", "parent", "admin"]) {
  test("public sample stays separate from live " + role, async ({page, context}, info) => {
    test.skip(info.project.name !== "local");
    await page.goto("/sign-in");
    await expect(page.getByRole("heading", { name: "Demo sign-in" })).toBeVisible();
    await expect(page.locator("input[name=email],input[name=code]")).toHaveCount(0);
    const password = page.getByLabel("Demo password", { exact: true });
    await password.fill("incorrect");
    await page.getByRole("button", { name: "Open demo" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Use the demo password");
    await page.getByLabel("Demo role").selectOption(role);
    await password.fill(samplePassword);
    await page.getByRole("button", { name: "Open demo" }).click();
    await expect(page).toHaveURL(new RegExp("/" + role + "$"));
    await expect(page.getByRole("main").getByRole("heading").first()).toBeVisible();
    expect((await context.cookies()).some(c => c.name === "skx_session")).toBe(false);
    const res = await page.request.get("/live/" + role, { maxRedirects: 0 });
    expect(res.headers().location).toContain("/login");
    await page.getByRole("button", { name: "Exit demo" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto("/" + role);
    await expect(page).toHaveURL(/\/login$/);
  });
}
