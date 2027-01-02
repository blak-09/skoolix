import { expect, test, type Page } from "@playwright/test";
import { paper as syntheticPdf } from "../helpers/paper";

async function login(page: Page, email: string, role: string) {
  await page.goto("/login?mode=local-test");
  const input = page.locator('input[name="email"]');
  await input.fill(email);
  await input.press("Enter");
  const code = await page.getByTestId("dev-code").innerText();
  const otp = page.locator('input[name="code"]');
  await otp.fill(code);
  await otp.press("Enter");
  await expect(page).toHaveURL(new RegExp("/live/" + role + "$"));
}

test("admin sees real school totals", async ({ page }) => {
  await login(page, "principal@sunrise.test", "admin");
  await expect(page.getByText("Active students").locator("..").locator("dd")).toHaveText("3");
});

test("teacher records attendance and the linked family sees the report", async ({ page, browser }, info) => {
  test.skip(info.project.name !== "local");
  test.setTimeout(180000);
  await login(page, "meena@sunrise.test", "teacher");
  await page.goto("/live/teacher/records");
  const learner=page.locator('select[name="roll:a0000000-0000-4000-8000-0000000000a1"]');
  await learner.selectOption("absent");
  await page.getByRole("button",{name:"Mark remaining present"}).click();
  await expect(learner).toHaveValue("absent");
  await expect(page.locator('select[name="roll:a0000000-0000-4000-8000-0000000000a2"]')).toHaveValue("present");
  await page.getByRole("button",{name:"Undo changes"}).click();
  await expect(learner).toHaveValue("");
  await expect(page.getByRole("button",{name:"Save attendance"})).toBeDisabled();
  await learner.selectOption("present");
  await page.getByRole("button",{name:"Save attendance"}).click();
  await expect(page.getByText("Saved.",{exact:true})).toBeVisible();
  const family=await browser.newPage({baseURL:info.project.use.baseURL});
  await login(family,"asha@parents.test","parent");
  await expect(family.getByText("Present",{exact:true}).first()).toBeVisible();
  await expect(family.getByText("Present",{exact:true}).first().locator("..").locator("dd")).toHaveText("1");
  await expect(family.getByText("100%",{exact:true}).first()).toBeVisible();
  await page.reload();
  await expect(learner).toHaveValue("present");
  for(const [route,kind] of [["remarks","remark"],["sports","sports"]]){
    await page.goto("/teacher/"+route);
    const form=page.locator("#activity");
    await form.locator("[name=student]").selectOption("a0000000-0000-4000-8000-0000000000a1");
    await form.getByLabel("Message to approved parents").fill("Synthetic update for "+kind);
    await form.getByRole("button",{name:"Share with family"}).click();
    await expect(page.getByText("Saved.",{exact:true})).toBeVisible();
    await expect(form.locator("select[name=kind]")).toHaveValue(kind);
    await family.goto("/parent/"+route);
    await expect(family.getByText("Synthetic update for "+kind)).toBeVisible();
    await expect(family.getByText("Synthetic update for "+(kind==="sports"?"remark":"sports"))).toHaveCount(0);
  }
  await family.goto("/parent/meetings");
  await family.getByLabel("Preferred date").first().fill(new Date(Date.now()+86400000).toISOString().slice(0,10));
  await family.getByLabel("Reason for meeting").first().fill("Review learning goals");
  await family.getByRole("button",{name:"Request class teacher meeting"}).first().click();
  await expect(family.getByText("Review learning goals")).toBeVisible();
  await page.goto("/teacher/meetings");
  await page.locator("article").filter({hasText:"Review learning goals"}).getByRole("button",{name:"Accept date"}).click();
  await expect(page.locator("article").filter({hasText:"Review learning goals"})).toContainText("accepted");
  await family.reload();
  await expect(family.locator("article").filter({hasText:"Review learning goals"})).toContainText("accepted");
  await test.step("Homework PDF through approval and family release",()=>checkHomework(page,family));
  const other = await browser.newPage({baseURL:info.project.use.baseURL});
  await test.step("Accept and decline meetings with isolated staff access",()=>checkMeetings(family,page,other));
  await family.close();
});

test("two-page PDF stays private through review and reaches the family only after publish", async ({ page, browser }, info) => {
  test.skip(info.project.name !== "local");
  await login(page, "meena@sunrise.test", "teacher");
  await page.goto("/live/teacher/tests/new");
  await page.locator('[name="title"]').fill("PDF practice");
  await page.locator('[name="keyRubric"]').first().fill("Full credit for the correct LCM");
  await page.getByRole("button",{name:"Remove line 3"}).click();
  await page.locator('[name="keyAnswer"]').nth(0).fill("720");
  await page.locator('[name="keyAnswer"]').nth(1).fill("24");
  await page.getByRole("button",{name:"Create test"}).click();
  await expect(page.getByRole("heading",{name:"PDF practice"})).toBeVisible();
  await expect(page.locator("main")).toContainText("Full credit for the correct LCM");
  const row=page.locator("li").filter({hasText:"Aarav Gupta"});
  await row.locator('input[type="file"]').setInputFiles({name:"long.pdf",mimeType:"application/pdf",buffer:syntheticPdf(7)});
  await expect(row.getByRole("alert")).toContainText("1–6 pages");
  const uploaded=page.waitForResponse(r=>r.url().endsWith("/api/copies/test"),{timeout:20000});
  await row.locator('input[type="file"]').setInputFiles({name:"example.pdf",mimeType:"application/pdf",buffer:syntheticPdf(2)});
  await expect(row.getByText(/Confirm student.*Aarav Gupta/)).toBeVisible();
  await row.getByText("Move later").click();
  await row.getByText("Rotate 90°").first().click();
  await row.getByText("Crop edges").first().click();
  await row.getByText("Restore original pages").click();
  await row.getByRole("button",{name:"Confirm and upload"}).click();
  const response=await uploaded;
  expect(await response.json()).toMatchObject({status:"checking"});
  await expect(async()=>{
    await page.reload();
    await expect(row).toContainText("AI is off",{timeout:2500});
  }).toPass({timeout:30000});
  const photos=row.locator('a[href^="/api/copies/file/"]');
  await expect(photos).toHaveCount(2);
  await expect(page.getByText(/Review identical uploads/)).toHaveCount(0);
  await row.getByRole("button",{name:"Next page"}).click();
  await row.getByLabel("Zoom").selectOption("150");
  await expect(row.getByLabel("Zoom")).toHaveValue("150");
  await row.getByRole("button",{name:"Previous page"}).click();
  const second=page.locator("li").filter({hasText:"Diya Singh"});
  await second.locator('input[type="file"]').setInputFiles({name:"same.pdf",mimeType:"application/pdf",buffer:syntheticPdf(2)});
  await second.getByRole("button",{name:"Confirm and upload"}).click();
  await expect(page.getByText("Review identical uploads (2)")).toBeVisible();
  await expect(second).toContainText("AI is off");
  await expect(page.getByRole("button",{name:/Publish 1 result/})).toHaveCount(0);
  const file=(await photos.first().getAttribute("href"))!;
  expect((await page.request.get(file)).headers()["content-type"]).toContain("image/jpeg");
  await expect(row.getByText("Check with AI on this device")).toBeVisible();
  await expect(row.getByText("WhatsApp")).toHaveCount(0);
  // Synthetic browser stand-in only. Never call the installed model in automated tests.
  await page.evaluate(() => {
    Object.defineProperty(window, "LanguageModel", { configurable: true, value: {
      availability: async () => "available",
      create: async () => ({
        destroy() {},
        prompt: async ([message]: {content: {value: Blob}[]}[]) => {
          const images = message.content.slice(1);
          if (images.length !== 2 || images.some(item => item.value.type !== "image/jpeg")) throw Error("missing pages");
          return JSON.stringify({
            pageReadable:true, instructionsOnPage:false, feedback:"Review question two.",
            questions:[
              {no:"1",studentWrote:"720",marks:1,verdict:"right",confidence:0.98,reason:"Matches the key"},
              {no:"2",studentWrote:"99",marks:0,verdict:"wrong",confidence:0.98,reason:"Expected 24"},
            ],
          });
        },
      }),
    } });
  });
  await row.getByText("Check with AI on this device").click();
  await expect(row.getByText(/Incorrect.*Expected 24/)).toBeVisible();
  await expect(page.getByRole("button",{name:/Publish 1 result/})).toHaveCount(0);
  await expect(row.getByRole("button",{name:"Approve these marks"})).toBeDisabled();
  await row.getByRole("button",{name:"Fill in draft marks and feedback"}).click();
  const family=await browser.newPage({baseURL:info.project.use.baseURL});
  await login(family,"asha@parents.test","parent");
  expect((await family.request.get(file)).status()).toBe(404);
  await expect(family.getByText("PDF practice")).toHaveCount(0);
  await expect(family.getByText("Review question two.")).toHaveCount(0);
  await expect(row.locator("textarea")).toHaveValue("Review question two.");
  await row.getByRole("button",{name:"Approve these marks"}).click();
  const publish=page.getByRole("button",{name:/Publish 1 result/});
  await expect(publish).toBeVisible();
  await family.reload();
  await expect(family.getByText("PDF practice")).toHaveCount(0);
  expect((await family.request.get(file)).status()).toBe(404);
  await publish.click();
  await expect(publish).toHaveCount(0);
  await row.getByRole("button",{name:"Open",exact:true}).click();
  await expect(row.locator('a[href^="https://wa.me/"]')).toHaveCount(0);
  await row.getByRole("checkbox",{name:/agreed to WhatsApp/}).check();
  const share=await row.getByRole("link",{name:/Open WhatsApp/}).getAttribute("href");
  expect(new URL(share!).searchParams.get("text")).toBe("A teacher-reviewed result is ready on Skoolix. Sign in privately at https://skoolix-gilt.vercel.app/login");
  await family.reload();
  const result=family.locator("li").filter({hasText:"PDF practice"});
  await expect(result).toContainText("1 / 2");
  await expect(result).toContainText("Q1 · 1 / 1");
  await expect(result).toContainText("Q2 · 0 / 1");
  await expect(result).toContainText("Review question two.");
  await expect(family.getByText(/Review identical uploads/)).toHaveCount(0);
  await expect(family.getByText("Subject totals")).toBeVisible();
  expect((await family.request.get(file)).headers()["content-type"]).toBe("image/jpeg");
  await family.close();
  await page.goto("/live/teacher/tests/new");
  await page.locator('[name="title"]').fill("Batch check");
  await page.getByRole("button",{name:"Remove line 3"}).click();
  await page.getByRole("button",{name:"Remove line 2"}).click();
  await page.locator('[name="keyQuestion"]').fill("72 times 10");
  await page.locator('[name="keyAnswer"]').fill("720");
  await page.getByRole("button",{name:"Create test"}).click();
  const batch=page.locator("details").filter({hasText:"Batch upload"});
  await batch.locator("summary").click();
  await batch.locator('input[type=file]').setInputFiles(["one.pdf","two.pdf"].map(name=>({name,mimeType:"application/pdf",buffer:syntheticPdf(1)})));
  await batch.locator("select").nth(0).selectOption({index:1});
  await batch.locator("select").nth(1).selectOption({index:1});
  await expect(batch.getByRole("checkbox")).toBeDisabled();
  await batch.locator("select").nth(1).selectOption({index:2});
  await batch.getByRole("checkbox").check();
  await batch.getByRole("button",{name:"Upload 2 copies"}).click();
  const match=page.getByText("Review identical uploads (1)");
  await match.click();
  await expect(page.locator("details").filter({has:match}).getByRole("link")).toHaveCount(2);
});

test("parent sees their child and cannot open admin data", async ({ page }) => {
  await login(page, "asha@parents.test", "parent");
  await expect(page.getByText(/Aarav Gupta/).first()).toBeVisible();
  await page.goto("/live/admin");
  await expect(page.getByRole("heading", { name: "No access here" })).toBeVisible();
});

test("teacher uploads a synthetic maths test and reviews the result", async ({ page }, info) => {
  const paper = await page.context().newPage();
  await paper.setContent('<main style="padding:80px;font:48px/2 Arial">Maths<br>1. Answer = 720<br>2. Answer = 99</main>');
  const buffer = await paper.screenshot({ type: "jpeg" });
  await paper.close();
  await login(page, "meena@sunrise.test", "teacher");
  const testId = "a0000000-0000-4000-8000-000000000301";
  const response = await page.request.post("/api/copies/test", {
    multipart: {
      testId, studentId: "a0000000-0000-4000-8000-0000000000a2",
      page: { name: "maths.jpg", mimeType: "image/jpeg", buffer },
    },
  });
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ status: "checking" });
  await page.goto("/live/teacher/tests/" + testId);
  const copy = page.locator("li").filter({ hasText: "Diya Singh" });
  await expect(async () => {
    await page.reload();
    await expect(copy).toBeVisible({ timeout: 3000 });
    const toggle = copy.locator('button[aria-expanded="false"]');
    if (await toggle.count()) await toggle.click();
    // The seeded key is 720 and 24, two marks each.
    await expect(copy).toContainText(info.project.name === "gemini" ? "AI suggested 2 / 4" : "AI is off", { timeout: 1500 });
  }).toPass({ timeout: 80_000, intervals: [1500, 3000, 5000] });
});

test("new family needs school approval and admin CSV import updates totals", async ({ page, browser }, info) => {
  test.skip(info.project.name !== "local");
  await login(page,"new.family@example.test","join");
  await page.getByRole("link",{name:"Admin",exact:true}).click();
  await activate(page,"x".repeat(43));
  await expect(page.getByRole("alert").filter({hasText:"Could not continue"})).toBeVisible();
  expect((await page.request.get("/live/platform/export")).status()).toBe(403);
  await page.getByRole("link",{name:"Teacher",exact:true}).click();
  await expect(page.getByText("Join as a teacher",{exact:true})).toBeVisible();
  await page.getByRole("link",{name:"Parent",exact:true}).click();
  await page.locator('input[name="name"]').fill("Synthetic Parent");
  await page.locator('input[name="code"]').fill("SUNRSE");
  await page.locator('input[name="admission"]').fill("S-1002");
  await page.locator('input[name="consent"]').check();
  await page.getByRole("button",{name:"Request parent access"}).click();
  await expect(page).toHaveURL(/\/live\/parent$/);
  await expect(page.getByText("Diya Singh",{exact:false})).toHaveCount(0);
  const teacher=await browser.newPage({baseURL:info.project.use.baseURL});
  await login(teacher,"meena@sunrise.test","teacher");
  await expect(teacher.getByText("Family access requests", { exact: false })).toHaveCount(0);

  await teacher.close();
  const office=await browser.newPage({baseURL:info.project.use.baseURL});
  await login(office,"principal@sunrise.test","admin");
  const request=office.locator("form").filter({hasText:"Synthetic Parent"});
  await request.getByRole("button",{name:"Approve access"}).click();
  await expect(request).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(/Diya Singh/).first()).toBeVisible();
  await office.getByText("Set up classes and subjects",{exact:true}).click();
  await office.locator('[name="csv"]').setInputFiles({
    name:"duplicate.csv",mimeType:"text/csv",buffer:Buffer.from("admission_no,student_name,class,roll_no\nS-1001,Synthetic Duplicate,8 B,40"),
  });
  await expect(office.getByText(/Existing 1/)).toBeVisible();
  await expect(office.locator('[name="confirm"]')).toHaveCount(0);
  await expect(office.getByText("Active students").locator("..").locator("dd")).toHaveText("3");
  await office.locator('[name="csv"]').setInputFiles({
    name:"class.csv",mimeType:"text/csv",buffer:Buffer.from("admission_no,student_name,class,roll_no\nX-40,Synthetic Learner,8 B,40"),
  });
  await expect(office.getByText(/Ready to import 1 of 1/)).toBeVisible();
  await office.locator('[name="confirm"]').check();
  await office.getByRole("button",{name:"Import students"}).click();
  await expect(office.getByText("Active students").locator("..").locator("dd")).toHaveText("4");
  await office.close();
});

test("the public signup surface never grants a fixture session", async({page},info)=>{
  test.skip(info.project.name!=="local");
  await page.goto("/sign-in");
  await expect(page.getByRole("heading",{name:"Welcome back"})).toBeVisible();
  await expect(page.getByText("Open demo")).toHaveCount(0);
  await expect(page.getByRole("checkbox",{name:/Remember me/})).toBeVisible();
  await page.getByRole("link",{name:"Create account"}).click();
  await expect(page.locator("[name=password]")).toHaveAttribute("minlength","12");
  await page.setViewportSize({width:375,height:812});
  await page.getByText("Teacher",{exact:true}).click();
  await expect(page.getByText(/Enter your school code/)).toBeVisible();
  await page.getByText("Parent",{exact:true}).click();
  await expect(page.getByText(/student's admission number/)).toBeVisible();
  await page.getByText("Admin",{exact:true}).click();
  await expect(page.getByText(/does not grant admin access/)).toBeVisible();
  await expect(page.locator("[name=activation]")).toHaveCount(0);

  await page.locator("[name=full_name]").fill("Synthetic Signup");
  await page.locator("[name=email]").fill("signup@example.invalid");
  await page.locator("[name=contact_phone]").fill("+91 98765 43210");
  await page.locator("[name=password]").fill("Registration123");
  await page.locator("[name=confirmPassword]").fill("DifferentValue123");
  await page.getByRole("button",{name:"Create account"}).click();
  await expect(page.getByText(/Passwords do not match/)).toBeVisible();
  await expect(page.locator("[name=full_name]")).toHaveValue("Synthetic Signup");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect((await page.request.get("/api/account/avatar")).status()).toBe(401);
  expect((await page.request.get("/live/platform/export")).status()).toBe(403);
});

test("a real stored enquiry is visible only in the platform inbox",async({page},info)=>{
  test.skip(info.project.name!=="local");
  await page.goto("/request-demo");
  const form=page.locator("form").filter({has:page.locator('[name="org"]')});
  for(const [key,value] of Object.entries({name:"Synthetic Contact",org:"Example Academy",city:"Mumbai",email:"contact@example.invalid",phone:"9876543210",requirements:"Review homework"}))
    await form.locator('[name="'+key+'"]').fill(value);
  await form.locator('[name="role"]').selectOption("owner");
  await form.locator('[name="students"]').selectOption("100to300");
  await form.locator('[name="state"]').fill("Maharashtra");
  await form.locator('[name="features"]').first().check();
  await form.locator('[name="orgType"][value="school"]').check();
  await form.locator('[name="consent"]').check();
  await form.locator("button[type=submit]").click();
  await expect(page.getByText("Request received")).toBeVisible();
  await login(page,"principal@sunrise.test","admin");
  expect((await page.request.get("/live/platform/export")).status()).toBe(403);
  await page.context().clearCookies();
  await login(page,"founder@skoolix.test","platform");
  await page.getByText(/Example Academy/).first().click();
  await page.locator('textarea[name="notes"]').fill("Sample note");
  await page.locator('select[name=status]').last().selectOption("contacted");
  await page.getByRole("button",{name:"Save request"}).click();
  await expect(page.getByText(/Example Academy.*contacted/)).toBeVisible();
  const exported=await page.request.get("/live/platform/export?status=contacted");
  expect(exported.status()).toBe(200);
  expect(await exported.text()).toContain("Sample note");
  for (const label of ["Pause requests","Open requests"]) {
    const settings=page.locator("details").filter({hasText:"Platform settings"});
    await page.waitForLoadState("networkidle");
    await expect(settings).toBeAttached();
    if (await settings.getAttribute("open") === null) await settings.locator("summary").click();
    await expect(settings.getByRole("button",{name:label})).toBeVisible({timeout:5000});
    await settings.getByRole("checkbox").check({timeout:5000});
    await settings.getByRole("button",{name:label}).click();
    await expect(settings).toContainText(label==="Pause requests"?"are paused":"are open");
    await page.reload();
  }
});

test("account edits persist and logout revokes the previous browser session",async({page,browser},info)=>{
  test.skip(info.project.name!=="local");
  await login(page,"ravi@sunrise.test","teacher");
  await page.goto("/live/account");
  await page.getByLabel("Full name").fill("Updated Teacher");
  await page.getByRole("button",{name:"Save profile"}).click();
  await expect(page.getByText("Your changes were saved.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Full name")).toHaveValue("Updated Teacher");
  const other=await browser.newContext({baseURL:info.project.use.baseURL,storageState:await page.context().storageState()});
  await page.getByRole("button",{name:"Sign out on all devices"}).click();
  await expect(page).toHaveURL(/\/login$/);
  const response=await other.request.get("/live/account",{maxRedirects:0});
  expect(response.headers().location).toContain("/login");
  await other.close();
});

test("school directory is scoped and a teacher invitation can be revoked",async({page},info)=>{
  test.skip(info.project.name!=="local");
  await login(page,"principal@sunrise.test","admin");
  await page.goto("/live/directory");
  await page.getByText("School, classes and staff").click();
  await page.getByText("Optional private invitation").click();
  await page.getByLabel("Teacher email").fill("invite@example.invalid");
  await page.getByRole("button",{name:"Create invitation"}).click();
  await expect(page).toHaveURL(/saved=1/);
  await page.reload();
  await page.getByText("School, classes and staff").click();
  const invite=page.locator("form").filter({hasText:"invite@example.invalid"});
  await invite.getByRole("checkbox").check();
  await invite.getByRole("button",{name:"Revoke invitation"}).click();
  await expect(invite).toHaveCount(0);
  await page.context().clearCookies();
  await login(page,"meena@sunrise.test","teacher");
  await page.goto("/live/directory?role=teacher");
  await expect(page.getByText(/Aarav Gupta/).first()).toBeVisible();
  await expect(page.getByText("School, classes and staff")).toHaveCount(0);
});

test("first profile, role hints, invitation and account navigation",async({page,browser},info)=>{
  test.skip(info.project.name!=="local");
  const email="staff-profile@example.invalid";
  await login(page,email,"join");
  await page.getByRole("link",{name:"Account settings"}).click();
  await expect(page).toHaveURL(/\/live\/account$/);
  await page.getByText("Teacher",{exact:true}).click();
  await page.getByLabel("Full name").fill("Synthetic Staff");
  await page.getByLabel("Contact phone").fill("+91 98765 43210");
  await page.getByRole("button",{name:"Save and continue"}).click();
  await expect(page.getByRole("heading",{name:"Join as a teacher"})).toBeVisible();
  const admin=await browser.newPage({baseURL:info.project.use.baseURL});
  await login(admin,"owner@brightfuture.test","admin");
  await admin.getByRole("link",{name:"Directory"}).click();
  await admin.getByText("School, classes and staff").click();
  await admin.getByText("Optional private invitation").click();
  await admin.getByLabel("Teacher email").fill(email);
  await admin.getByRole("button",{name:"Create invitation"}).click();
  await expect(admin).toHaveURL(/saved=1/);
  const pass=await issueFor(admin,email);
  await admin.close();
  await activate(page,pass);
  await expect(page).toHaveURL(/live\/teacher$/);
  await expect(page.locator("header").getByText("Teacher",{exact:true})).toBeVisible();
  await page.getByRole("link",{name:"Account",exact:true}).click();
  await expect(page.getByLabel("Contact phone")).toHaveValue("+919876543210");
  await page.getByRole("button",{name:/· Teacher/}).click();
  await page.getByRole("link",{name:"Students",exact:true}).click();
  await page.getByRole("button",{name:"Search students"}).click();
  await expect(page).toHaveURL(/role=teacher/);
  await page.getByRole("link",{name:"Dashboard"}).click();
  await expect(page).toHaveURL(/live\/teacher$/);
  await page.getByRole("button",{name:"Sign out",exact:true}).click();
  await expect(page).toHaveURL(/login$/);
});

test("platform users list shows assigned roles and last sign-in",async({page},info)=>{
  test.skip(info.project.name!=="local");
  await login(page,"founder@skoolix.test","platform");
  await page.getByText("Users and deletion requests").click();
  await page.getByLabel("Search users").fill("meena@sunrise.test");
  await page.getByRole("button",{name:"Search",exact:true}).click();
  await expect(page.getByText(/Sunrise.*Teacher/).first()).toBeVisible();
  await expect(page.getByText(/Last sign-in/).first()).toBeVisible();
});

test("multiple authorized roles require a dashboard choice and keep the correct school",async({page},info)=>{
  test.skip(info.project.name!=="local");
  await login(page,"owner@brightfuture.test","admin");
  await page.getByRole("link",{name:"Directory"}).click();
  await page.getByText("School, classes and staff").click();
  await page.getByText("Optional private invitation").click();
  await page.getByLabel("Teacher email").fill("vikram@parents.test");
  await page.getByRole("button",{name:"Create invitation"}).click();
  await expect(page).toHaveURL(/saved=1/);
  const pass=await issueFor(page,"vikram@parents.test");
  await page.getByRole("button",{name:"Sign out",exact:true}).click();
  await expect(page).toHaveURL(/login$/);
  await login(page,"vikram@parents.test","parent");
  await page.goto("/live/join?role=teacher");
  await activate(page,pass);
  await expect(page.getByRole("heading",{name:"Choose your dashboard"})).toBeVisible();
  await page.getByRole("button",{name:/Bright Future Coaching · Teacher/}).click();
  await expect(page).toHaveURL(/live\/teacher$/);
  await expect(page.locator("header")).toContainText("Bright Future Coaching");
  await page.getByRole("link",{name:"Account",exact:true}).click();
  await page.getByRole("button",{name:/Sunrise Public School · Parent/}).click();
  await expect(page).toHaveURL(/live\/parent$/);
  await expect(page.locator("header")).toContainText("Sunrise Public School");
  await page.goto("/live/admin");
  await expect(page.getByRole("heading",{name:"No access here"})).toBeVisible();
});

async function checkHomework(page:Page,family:Page){
  await page.goto("/live/teacher/homework/new");
  await expect(page.locator('[name="keyRubric"]')).toHaveCount(0);
  await page.locator('[name="title"]').fill("Practice only");
  await page.locator('[name="instructions"]').fill("Show both steps clearly.");
  await page.locator('[name="chapter"]').fill("Whole numbers");
  await page.locator('[name="checkMode"]').selectOption("ai_auto");
  await page.getByRole("button",{name:"Remove line 3"}).click();
  await page.locator('[name="keyQuestion"]').nth(0).fill("What is 72 times 10?");
  await page.locator('[name="keyQuestion"]').nth(1).fill("What is 6 times 4?");
  await page.locator('[name="keyAnswer"]').nth(0).fill("720");
  await page.locator('[name="keyAnswer"]').nth(1).fill("24");
  await page.getByRole("button",{name:"Post homework"}).click();
  await expect(page.getByRole("heading",{name:"Practice only"})).toBeVisible();
  await expect(page.getByText("Show both steps clearly.").filter({visible:true})).toBeVisible();
  await expect(page.getByText("Whole numbers")).toBeVisible();
  const row=page.locator("li").filter({hasText:"Aarav Gupta"});
  const upload=page.waitForResponse(r=>r.url().endsWith("/api/copies/homework"));
  await row.locator('input[type="file"]').setInputFiles({name:"practice.pdf",mimeType:"application/pdf",buffer:syntheticPdf(1)});
  await row.getByRole("button",{name:"Confirm and upload"}).click();
  expect((await upload).status()).toBe(200);
  await expect(async()=>{
    await page.reload();
    await expect(row).toContainText("AI is off",{timeout:2000});
  }).toPass({timeout:30000});
  await expect(row).toContainText("What is 72 times 10?");
  await expect(row).toContainText("What is 6 times 4?");
  await page.evaluate(()=>Object.defineProperty(window,"LanguageModel",{configurable:true,value:{availability:async()=>"unavailable"}}));
  await row.getByText("Check with AI on this device").click();
  await expect(row).toContainText("Nothing was downloaded");
  await expect(row.getByRole("button",{name:"Approve and share marks"})).toBeEnabled();
  await page.evaluate(()=>{
    Object.defineProperty(window,"LanguageModel",{configurable:true,value:{
      availability:async()=>"available",
      create:async()=>({destroy(){},prompt:async (messages:{content:{type:string}[]}[])=>{
        if(messages[0].content.filter(item=>item.type==="image").length!==1)throw Error("Missing page");
        return JSON.stringify({pageReadable:true,instructionsOnPage:false,feedback:"Practice reviewed.",
          questions:[
            {no:"1",studentWrote:"720",marks:1,verdict:"right",confidence:0.98,reason:"Matches the key"},
            {no:"2",studentWrote:"99",marks:0,verdict:"wrong",confidence:0.98,reason:"Check multiplication"},
          ]});
      }}),
    }});
  });
  await row.getByText("Check with AI on this device").click();
  const approve=row.getByRole("button",{name:"Approve and share marks"});
  await expect(row.getByText(/720.*Correct.*1 \/ 1/)).toBeVisible();
  await expect(row.getByText(/99.*Incorrect.*0 \/ 1/)).toBeVisible();
  await expect(approve).toBeDisabled();
  await row.getByRole("button",{name:"Fill in draft marks and feedback"}).click();
  await expect(row.locator("textarea")).toHaveValue("Practice reviewed.");
  await expect(approve).toBeEnabled();
  {
    await family.goto("/live/parent?view=marks");
    const result=family.locator("li").filter({hasText:"Practice only"});
    await expect(result).toHaveCount(0);
    await family.goto("/live/parent?view=homework");
    await expect(result).toContainText("The teacher is checking it.");
    await expect(result).not.toContainText(/Practice reviewed|Q1|Q2|1 \/ 2/);
    await row.locator("textarea").fill("Teacher checked this practice. Retry question two.");
    await approve.click();
    await expect(approve).toHaveCount(0);
    await family.reload();
    await expect(result).toContainText("Teacher checked this practice. Retry question two.");
    await family.goto("/live/parent?view=marks");
    await expect(result).toContainText("1 / 2");
    await expect(result).toContainText("Q1 · 1 / 1");
    await expect(result).toContainText("Q2 · 0 / 1");
    await expect(result).toContainText("Teacher checked this practice. Retry question two.");
    await expect(result).not.toContainText("Practice reviewed.");
    await expect(family.getByRole("heading",{name:"Student practice"}).first()).toBeVisible();
    await page.goto("/live/teacher?view=progress");
    await expect(page.getByRole("heading",{name:"Academic progress"})).toBeVisible();
    await page.getByLabel("Assessment",{exact:true}).selectOption("Homework");
    for(const [name,ext] of [["Export CSV","csv"],["Excel XML","xml"]]){
      const download=page.waitForEvent("download");
      await page.getByRole("button",{name,exact:true}).click();
      const file=await download;
      expect(file.suggestedFilename()).toBe("academic-progress."+ext);
      expect(await file.failure()).toBeNull();
    }
    await page.getByText(/Student records \(/).click();
    await expect(page.getByText("Aarav Gupta · Practice only",{exact:true})).toBeVisible();
  }
}

async function checkMeetings(page:Page,teacher:Page,other:Page){
  const teacherRoute = "/live/teacher/records?view=meeting";
  const request = (p: Page, note: string) => p.locator("article").filter({ hasText: note });
  try {
    await login(other,"ravi@sunrise.test","teacher");
    await page.goto("/live/parent?view=meeting");
    const panel = page.locator("section").filter({
      has: page.getByRole("heading", { name: "Meeting requests", exact: true }),
    }).last();
    const send = panel.getByRole("button", { name: "Request class teacher meeting" });
    for (const [index, decision] of (["accepted", "declined"] as const).entries()) {
      const note = "Synthetic family discussion " + (index + 1);
      const day = new Date(Date.now() + (index + 2) * 86400000).toISOString().slice(0, 10);
      await panel.getByLabel("Preferred date").fill(day);
      await panel.getByLabel("Reason for meeting").fill(note);
      await send.click();
      await expect(request(page, note)).toContainText("pending");
      await expect(send).toHaveCount(0);
      await other.goto(teacherRoute);
      await expect(other.getByRole("heading", { name: "Meeting requests" })).toBeVisible();
      await expect(other.getByText(note)).toHaveCount(0);
      await teacher.goto(teacherRoute);
      const row = request(teacher, note);
      await expect(row).toContainText(day);
      await expect(row).toContainText("pending");
      await row.getByRole("button", { name: decision === "accepted" ? "Accept date" : "Decline" }).click();
      await expect(row).toContainText(decision);
      await teacher.reload();
      await expect(row).toContainText(decision);
      await expect(row.getByRole("button")).toHaveCount(0);
      await page.reload();
      await expect(request(page, note)).toContainText(decision);
      await expect(send).toBeEnabled();
    }
    await expect(request(page, "Synthetic family discussion 1")).toContainText("accepted");
  } finally {
    await other.close();
  }
}

async function issueFor(page:Page,email:string){
  const panel=page.locator("details").filter({hasText:"School, classes and staff"}).first();
  if(await panel.getAttribute("open")===null)await panel.locator("summary").first().click();
  const box=page.getByText("Activate "+email,{exact:true}).locator("..");
  await box.getByLabel("Assigned class").selectOption({index:1});
  await box.getByLabel("Assigned subject").selectOption({index:1});
  await box.getByRole("checkbox").check();
  await box.getByRole("button",{name:"Issue activation code"}).click();
  return box.locator("output").innerText();
}
async function activate(page:Page,pass:string){
  await page.getByText("Already received a private invitation?").click();
  await page.getByLabel("Activation code").fill(pass);
  await page.getByLabel("Designation").fill("Teacher");
  await page.getByRole("button",{name:"Activate invitation"}).click();
}
