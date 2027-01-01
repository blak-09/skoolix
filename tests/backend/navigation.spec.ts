import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, email: string, role: string) {
  await page.goto("/login?mode=local-test");
  const input = page.locator('input[name="email"]');
  await input.fill(email);
  await input.press("Enter");
  await expect(page.getByTestId("dev-code")).toBeVisible();
  const code = await page.getByTestId("dev-code").innerText();
  const otp = page.locator('input[name="code"]');
  await otp.fill(code);
  await otp.press("Enter");
  await expect(page).toHaveURL(new RegExp("/live/" + role + "$"));
}


const accounts = {
  admin: "principal@sunrise.test",
  teacher: "ravi@sunrise.test",
  parent: "asha@parents.test",
};
for(const role of ["admin","teacher","parent"] as const){
  test(role+" dashboard, sidebar, bottom tabs and More",async({page},info)=>{
    test.skip(info.project.name!=="local");
    test.setTimeout(160000);
    const failures:string[]=[];
    page.on("pageerror",e=>failures.push(e.name));
    await login(page,accounts[role],role);
    const menu=page.getByRole("navigation",{name:"Main menu",exact:true});
    const links=menu.getByRole("link");
    await expect(links).toHaveCount(role==="teacher"?10:9);
    await page.screenshot({path:info.outputPath("desktop.png")});
    const destinations=await links.evaluateAll(nodes=>nodes.map(n=>n.getAttribute("href")!));
    expect(new Set(destinations).size).toBe(destinations.length);
    for(const href of destinations){
      await menu.locator('a[href="'+href+'"]').click();
      await expect(page).toHaveURL(new URL(href,info.project.use.baseURL).href);
      await expect(page.locator("main h1").first()).toBeVisible();
    }
    await page.goto("/live/"+role);
    await page.setViewportSize({width:375,height:812});
    await expect(links).toHaveCount(4);
    await expect(menu).toBeInViewport();
    await page.screenshot({path:info.outputPath("mobile.png")});
    for(const [i,href] of destinations.entries()){
      if(i>=4) await menu.getByRole("button",{name:"More"}).click();
      const container=i>=4?page.getByRole("dialog"):menu;
      await container.locator('a[href="'+href+'"]').click();
      await expect(page).toHaveURL(new URL(href,info.project.use.baseURL).href);
      await expect(page.locator("main h1").first()).toBeVisible();
      await expect(page.locator("main")).not.toContainText(/No access here|Something went wrong|Sample data/);
      await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0);
      if(role==="admin" && href.includes("notifications")){
        await page.getByLabel("Copies awaiting teacher review").uncheck();
        await page.getByRole("button",{name:"Save reminders"}).click();
        await expect(page.getByText("Reminder settings saved.")).toBeVisible();
        await page.reload();
        await expect(page.getByLabel("Copies awaiting teacher review")).not.toBeChecked();
      }
      if(role==="parent" && href.includes("view=meeting")){
        const form=page.locator("form").filter({hasText:"Request class teacher meeting"}).first();
        await form.getByLabel("Preferred date").fill(new Date(Date.now()+86400000).toISOString().slice(0,10));
        await form.getByLabel("Reason for meeting").fill("Synthetic progress discussion");
        await form.getByRole("button").click();
        await expect(page.getByText("Synthetic progress discussion")).toBeVisible();
      }
      if(role==="teacher" && href.includes("view=review")){
        await page.evaluate(()=>{
          Object.defineProperty(window,"LanguageModel",{configurable:true,value:{
            availability:async()=>"available",
            create:async()=>({destroy(){},prompt:async (messages:{content:{type:string;value:Blob}[]}[])=>{
              const image=messages[0].content.find(item=>item.type==="image")?.value;
              if(!image?.size || image.type!=="image/png")throw Error("Missing PNG");
              return JSON.stringify({pageReadable:true,instructionsOnPage:false,feedback:"Synthetic check.",questions:[
                {no:"1",studentWrote:"4",marks:2,verdict:"right",confidence:0.98,reason:"Correct sum"},
                {no:"2",studentWrote:"9",marks:0,verdict:"wrong",confidence:0.98,reason:"Incorrect sum"},
              ]});
            }}),
          }});
        });
        await page.getByRole("button",{name:"Recheck browser support"}).click();
        for(const mode of ["homework","exam"]){
          await page.getByRole("button",{name:"Verify "+mode}).click();
        }
        await expect(page.getByText("Matched expected answers and marks",{exact:false})).toHaveCount(2);
      }
      if(role==="teacher" && href.includes("#activity")){
        await expect(page.locator("#activity select[name=kind]")).toHaveValue(href.includes("meeting")?"meeting":"remark");
      }
    }
    if(role==="admin"){
      await page.goto("/admin/letter");
      await expect(page.getByRole("button",{name:"Print or save as PDF"})).toBeVisible();
      await page.goto("/admin/students/import");
      await expect(page.getByRole("heading",{name:"Import students"})).toBeVisible();
    }
    expect(failures).toEqual([]);
  });
}
