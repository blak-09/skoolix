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

test("teacher records attendance and the linked family sees the report", async ({ page }, info) => {
  test.skip(info.project.name !== "local");
  await login(page, "meena@sunrise.test", "teacher");
  await page.goto("/live/teacher/records");
  await page.locator('select[name="roll:a0000000-0000-4000-8000-0000000000a1"]').selectOption("present");
  await page.getByRole("button",{name:"Save attendance"}).click();
  await expect(page.getByText("Saved.",{exact:true})).toBeVisible();
  await page.context().clearCookies();
  await login(page,"asha@parents.test","parent");
  await expect(page.getByText("Present",{exact:true}).first()).toBeVisible();
  await expect(page.getByText("Present",{exact:true}).first().locator("..").locator("dd")).toHaveText("1");
});

test("two-page PDF stays private through review and reaches the family only after publish", async ({ page, browser }, info) => {
  test.skip(info.project.name !== "local");
  await login(page, "meena@sunrise.test", "teacher");
  await page.goto("/live/teacher/tests/new");
  await page.locator('[name="title"]').fill("PDF practice");
  await page.getByRole("button",{name:"Remove line 3"}).click();
  await page.locator('[name="keyAnswer"]').nth(0).fill("720");
  await page.locator('[name="keyAnswer"]').nth(1).fill("24");
  await page.getByRole("button",{name:"Create test"}).click();
  await expect(page.getByRole("heading",{name:"PDF practice"})).toBeVisible();
  const row=page.locator("li").filter({hasText:"Aarav Gupta"});
  await row.locator('input[type="file"]').setInputFiles({name:"long.pdf",mimeType:"application/pdf",buffer:syntheticPdf(7)});
  await expect(row.getByRole("alert")).toContainText("1–6 pages");
  const uploaded=page.waitForResponse(r=>r.url().endsWith("/api/copies/test"),{timeout:20000});
  await row.locator('input[type="file"]').setInputFiles({name:"example.pdf",mimeType:"application/pdf",buffer:syntheticPdf(2)});
  const response=await uploaded;
  expect(await response.json()).toMatchObject({status:"checking"});
  await expect(async()=>{
    await page.reload();
    await expect(row).toContainText("AI is off",{timeout:2500});
  }).toPass({timeout:30000});
  const photos=row.locator('a[href^="/api/copies/file/"]');
  await expect(photos).toHaveCount(2);
  await expect(page.getByText(/Review identical uploads/)).toHaveCount(0);
  const second=page.locator("li").filter({hasText:"Diya Singh"});
  await second.locator('input[type="file"]').setInputFiles({name:"same.pdf",mimeType:"application/pdf",buffer:syntheticPdf(2)});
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
  await row.getByRole("button",{name:"Fill in draft marks and feedback"}).click();
  const family=await browser.newPage({baseURL:info.project.use.baseURL});
  await login(family,"asha@parents.test","parent");
  expect((await family.request.get(file)).status()).toBe(404);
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
  await expect(family.getByText(/Review identical uploads/)).toHaveCount(0);
  await expect(family.getByText("Subject totals")).toBeVisible();
  expect((await family.request.get(file)).headers()["content-type"]).toBe("image/jpeg");
  await family.close();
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
  await page.locator('input[name="name"]').fill("Synthetic Parent");
  await page.locator('input[name="code"]').fill("SUNRSE");
  await page.locator('input[name="admission"]').fill("S-1002");
  await page.locator('input[name="consent"]').check();
  await page.getByRole("button",{name:"Request parent access"}).click();
  await expect(page).toHaveURL(/\/live\/parent$/);
  await expect(page.getByText("Diya Singh",{exact:false})).toHaveCount(0);
  const teacher=await browser.newPage({baseURL:info.project.use.baseURL});
  await login(teacher,"meena@sunrise.test","teacher");
  await expect(teacher.getByText("Family access requests", { exact: false })).toBeVisible();
  await expect(teacher.locator("form").filter({hasText:"Diya Singh"}).first()).toBeVisible();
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
