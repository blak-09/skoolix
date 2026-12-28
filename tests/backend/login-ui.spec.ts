import {expect,test} from "@playwright/test";

test("login stays usable on phones and desktop, including cancelled Google sign-in",async({page},info)=>{
  test.skip(info.project.name!=="local");
  for(const width of [1280,375]){
    await page.setViewportSize({width,height:800});
    await page.goto("/login");
    await expect(page.getByRole("heading",{name:"Welcome back"})).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.getByRole("button",{name:"Show password"}).click();
    await expect(page.locator("input[name=password]")).toHaveAttribute("type","text");
    await page.getByRole("button",{name:"Hide password"}).click();
    await page.getByRole("link",{name:"Forgot password?"}).click();
    await expect(page.getByRole("button",{name:"Send reset code"})).toBeVisible();
    await page.goto("/auth/callback?error=access_denied");
    await expect(page.locator("main").getByRole("alert")).toContainText("cancelled");
    await expect(page).toHaveURL(/login\?error=cancelled$/);
  }
});
