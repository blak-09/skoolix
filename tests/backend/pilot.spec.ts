import {test,expect,type Page} from "@playwright/test";
import {paper} from "../helpers/paper";

async function localLogin(page:Page,email:string){
  await page.goto("/login?mode=local-test");
  const input=page.locator("[name=email]");
  await input.fill(email);
  await input.press("Enter");
  const pin=await page.getByTestId("dev-code").innerText();
  await page.locator("[name=code]").fill(pin);
  await page.locator("[name=code]").press("Enter");
  await expect(page).toHaveURL(/\/live\//);
}
async function signOut(page:Page){
  await page.getByRole("button",{name:"Sign out",exact:true}).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/login/);
  expect((await page.request.get("/live/account",{maxRedirects:0})).status()).toBe(307);
}
test("pilot from school creation to a family receiving marked homework",async({page,browser},info)=>{
  test.skip(info.project.name!=="local");
  test.setTimeout(170000);
  const newPage=()=>browser.newPage({baseURL:info.project.use.baseURL,viewport:{width:390,height:820}});
  const school="Pilot Academy East",admin="pilot-office@example.invalid",teacher="pilot-staff@example.invalid";
  const office=page;
  await office.goto("/register-school");
  await expect(office).toHaveURL(/mode=register&join=admin/);
  await expect(office.locator("[name=activation]")).toHaveCount(0);
  await localLogin(office,admin);
  await office.goto("/register-school");
  await office.getByLabel("School or coaching centre name").fill(school);
  await office.getByRole("button",{name:"Create school"}).click();
  await expect(office).toHaveURL(/live\/admin$/);
  await office.goto("/register-school");
  await expect(office).toHaveURL(/live\/admin$/);
  const setup=office.locator("#setup");
  await office.locator("#family-requests").waitFor();
  await office.evaluate(()=>{
    Object.defineProperty(navigator,"clipboard",{configurable:true,value:{
      writeText:async(value:string)=>{document.body.dataset.copied=value;}
    }});
  });
  await office.getByRole("button",{name:"Copy code"}).click();
  await expect(office.locator("body")).toHaveAttribute("data-copied",await office.locator("#parent-instructions strong").innerText());
  for(const width of [1280,375]){
    await office.setViewportSize({width,height:860});
    await expect.poll(()=>office.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0);
    await office.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
    await expect(office.getByRole("button",{name:"Sign out",exact:true})).toBeInViewport();
    await office.screenshot({path:info.outputPath("overview-"+width+".png")});
    await office.locator("summary").filter({hasText:"Requests, invitations and AI usage"}).click();
    await expect(office.getByText("AI checks this month")).toBeVisible();
    await office.locator("summary").filter({hasText:"Requests, invitations and AI usage"}).click();
    for(const id of ["school-tools","subjects","attendance","family-requests"]){
      await office.locator('a[href="#'+id+'"]').first().click();
      await expect(office.locator("#"+id)).toBeInViewport();
    }
  }
  await office.evaluate(()=>Object.defineProperty(navigator,"clipboard",{configurable:true,value:undefined}));
  await office.getByRole("button",{name:"Copy code"}).click();
  await expect(office.getByText("Select and copy the code manually.")).toBeVisible();
  await office.setViewportSize({width:1280,height:860});
  for(const [key,value] of Object.entries({official:admin,mobile:"9888888888",city:"Mumbai",state:"Maharashtra",students:"1",teachers:"1",adminName:"Synthetic Principal",adminPhone:"9888888888",designation:"Director"}))
    await setup.locator("[name="+key+"]").fill(value);
  await setup.getByRole("button",{name:"Save profile and year"}).click();
  await expect(office.getByText("Setup progress saved.")).toBeVisible();
  await office.reload();
  await expect(setup.locator("[name=official]")).toHaveValue(admin);
  const schoolCode=await office.locator("#parent-instructions strong").innerText();
  await office.getByRole("link",{name:"Classes & students"}).click();
  await expect(office).toHaveURL(/live\/directory$/);
  const open=async()=>{const el=office.locator("details").filter({hasText:"School, classes and staff"}).first();
    if(await el.getAttribute("open")===null)await el.locator("summary").first().click();};
  await open();
  await office.getByLabel("Class or batch").fill("8 A");
  await office.getByRole("button",{name:"Add class"}).click();
  await expect(office.getByLabel("Student class").locator("option")).toHaveCount(1);
  await open();
  await office.getByLabel("Student name",{exact:true}).fill("Synthetic Learner East");
  await office.getByLabel("Admission number",{exact:true}).fill("E-101");
  await office.getByRole("button",{name:"Add student"}).click();
  await expect(office.getByText("Synthetic Learner East",{exact:false}).first()).toBeVisible();
  await office.getByLabel("Student name or admission number",{exact:true}).fill("missing-identifier");
  await office.getByRole("button",{name:"Search students"}).click();
  await expect(office.getByText("No matching students.")).toBeVisible();
  await office.getByRole("link",{name:"Clear filters"}).click();
  await expect(office.getByLabel("Student name or admission number",{exact:true})).toHaveValue("");
  const learner=office.locator("details").filter({has:office.locator("summary").filter({hasText:"Synthetic Learner East"})});
  await learner.locator("summary").click();
  await learner.getByLabel("Roll number").fill("12");
  await learner.getByRole("checkbox").check();
  await learner.getByRole("button",{name:"Save student"}).click();
  // Wait for the server-rendered value, since typing already changed the input property.
  await expect(learner.getByLabel("Roll number")).toHaveAttribute("value","12");
  await office.reload();
  await expect(learner.getByLabel("Roll number")).toHaveValue("12");
  await expect(office.locator("summary").filter({hasText:"Synthetic Learner East"})).toHaveCount(1);
  await open();
  const educator=await newPage();
  await localLogin(educator,teacher);
  await educator.goto("/live/join?role=teacher");
  await educator.getByLabel("School code").fill(schoolCode);
  await educator.getByRole("button",{name:"Request teacher access"}).click();
  await expect(educator.getByText(/Waiting for admin approval/)).toBeVisible();
  await office.goto("/admin/requests");
  const staffBox=office.locator("form").filter({hasText:teacher,has:office.getByRole("button",{name:"Add teacher"})});
  await staffBox.getByLabel("Assigned class").selectOption({index:1});
  await staffBox.getByLabel("Assigned subject").selectOption({label:"Mathematics"});
  await staffBox.getByRole("checkbox").check();
  await staffBox.getByRole("button",{name:"Add teacher"}).click();
  await expect(staffBox).toHaveCount(0);
  await expect(office).toHaveURL(/view=requests&updated=teacher/);
  await educator.goto("/live");
  await expect(educator).toHaveURL(/live\/teacher$/);
  const family=await newPage();
  await localLogin(family,"pilot-family@example.invalid");
  await family.goto("/live/join?role=parent");
  for(const [k,v] of Object.entries({name:"Pilot Guardian",code:schoolCode,admission:"E-101"}))
    await family.locator("input[name="+k+"]").fill(v);
  await family.locator("[name=consent]").check();
  await family.getByRole("button",{name:"Request parent access"}).click();
  await expect(family.getByText(/Your request is pending/)).toBeVisible();
  await expect(family.getByText(/Synthetic Learner East/)).toHaveCount(0);
  await office.goto("/admin/requests");
  await office.getByRole("button",{name:"Reject",exact:true}).click();
  await expect(office.getByLabel("Reason if rejecting")).toBeFocused();
  await office.getByRole("button",{name:"Approve access"}).click();
  await expect(office.getByRole("button",{name:"Approve access"})).toHaveCount(0);
  await expect(office).toHaveURL(/view=requests&updated=family/);
  await office.reload();
  await expect(office.getByText("approved",{exact:true})).toBeVisible();
  await office.goto("/live/admin");
  await office.getByRole("button",{name:/Complete setup/}).click();
  await expect(office.getByRole("button",{name:/Setup complete/})).toBeDisabled();
  await educator.goto("/live/teacher/homework/new");
  await educator.locator("[name=title]").fill("Pilot addition");
  await educator.getByRole("button",{name:"Remove line 3"}).click();
  await educator.getByRole("button",{name:"Remove line 2"}).click();
  await educator.locator("[name=keyAnswer]").fill("4");
  await educator.getByRole("button",{name:"Post homework"}).click();
  await expect(educator.getByRole("heading",{name:"Pilot addition"})).toBeVisible();
  await family.reload();
  await expect(family.getByText("Pilot addition").first()).toBeVisible();
  const upload=family.waitForResponse(r=>r.url().endsWith("/api/copies/homework"));
  await family.locator("input[type=file]").first().setInputFiles({name:"addition.pdf",mimeType:"application/pdf",buffer:paper(1)});
  await expect(family.getByRole("img",{name:"Homework page 1"})).toBeVisible();
  await family.getByRole("button",{name:"Submit homework"}).click();
  expect((await upload).status()).toBe(200);
  await educator.reload();
  await educator.locator("textarea").fill("Practice feedback from the teacher");
  await educator.getByRole("button",{name:"Approve and share marks"}).click();
  await expect(educator.getByRole("button",{name:"Approve and share marks"})).toHaveCount(0);
  await family.reload();
  await expect(family.getByText("Practice feedback from the teacher")).toBeVisible();
  await family.goto("/parent/alerts");
  await family.getByRole("link",{name:"View results and feedback"}).click();
  await expect(family.getByText("Practice feedback from the teacher")).toBeVisible();
  for(const current of [office,educator,family])await signOut(current);
  for(const current of [office,educator,family])await current.close();
});

test("signed-in visitor can sign out from the home page",async({page},info)=>{
  test.skip(info.project.name!=="local");
  await localLogin(page,"logout-header@example.invalid");
  await page.goto("/");
  await page.getByRole("button",{name:"Sign out",exact:true}).click();
  await expect(page).toHaveURL(/\/login$/);
  expect((await page.request.get("/live/account",{maxRedirects:0})).status()).toBe(307);
});
