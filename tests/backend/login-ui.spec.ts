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
    await expect(page.getByRole("button",{name:"Request password reset"})).toBeVisible();
    await page.goto("/auth/callback?error=access_denied");
    await expect(page.locator("main").getByRole("alert")).toContainText("cancelled");
    await expect(page).toHaveURL(/login\?error=cancelled$/);
  }
});

test("homepage opens the copy check and shows review before family access",async({page},info)=>{
  test.skip(info.project.name!=="local");
  for(const width of [375,1280]){
    await page.setViewportSize({width,height:800});
    await page.emulateMedia({reducedMotion:"no-preference"});
    await page.goto("/");
    await page.getByRole("link",{name:"See it check homework"}).click();
    await expect(page).toHaveURL(/#copy-check$/);
    const check=page.locator("#copy-check");
    await expect(check.getByRole("img")).toBeInViewport();
    const stage=check.locator('[aria-current="step"]');
    await expect.poll(()=>check.evaluate(el=>Math.abs(el.getBoundingClientRect().top-44))).toBeLessThan(50);
    await expect(page.locator("html")).not.toHaveClass(/lenis-scrolling/);
    await page.mouse.wheel(0,width===375?580:760);
    await expect(stage).toHaveText("Teacher review");
    await expect(page.locator("html")).not.toHaveClass(/lenis-scrolling/);
    await page.mouse.wheel(0,390);
    await expect(stage).toHaveText("Family access");
    await expect(check.getByText("Teacher approved").filter({visible:true})).toBeInViewport();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.reload();
    await expect(stage).toHaveText("Family access");
  }
});

test("homework and exam previews respect approval and publication",async({page},info)=>{
  test.skip(info.project.name!=="local");
  await page.goto("/");
  const demo=page.getByRole("region",{name:"Interactive checking demonstration"});
  await demo.getByText("Show suggested marks").click();
  await demo.getByText("Approve and share demo").click();
  await expect(demo).toContainText("Released score");
  await demo.getByRole("button",{name:"Exam",exact:true}).click();
  await demo.getByText("Show suggested marks").click();
  await demo.getByLabel("Teacher marks for Q2").selectOption("1");
  await demo.getByText("Approve demo marks").click();
  await expect(demo).toContainText("Approved score");
  await expect(demo).not.toContainText("Family can view");
  await demo.getByText("Publish demo result").click();
  await expect(demo).toContainText("3 / 4");
  await expect(demo).toContainText("Family can view");
});
