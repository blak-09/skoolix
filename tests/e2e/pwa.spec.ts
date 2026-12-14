import { expect, test } from "@playwright/test";
import { expectAccessible } from "./helpers";

test.describe("installable app (PWA)", () => {
  test("manifest and icons are served from our own domain", async ({
    request,
  }) => {
    const res = await request.get("/manifest.webmanifest");
    expect(res.ok()).toBe(true);
    const m = await res.json();
    expect(m.display).toBe("standalone");
    expect(m.start_url).toBe("/sign-in");
    expect(
      m.icons.some((i: { purpose: string }) => i.purpose === "maskable"),
    ).toBe(true);
    for (const icon of m.icons as { src: string }[]) {
      expect(icon.src.startsWith("/")).toBe(true);
      expect((await request.get(icon.src)).ok()).toBe(true);
    }
  });

  test("after one visit, the app opens with no internet; other pages show the offline page", async ({
    page,
    context,
  }) => {
    await page.goto("/parent");
    await expect(
      page.getByRole("heading", { name: "Homework to upload" }),
    ).toBeVisible();
    // Wait until the service worker is in charge and has saved this page and its files.
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      for (let i = 0; i < 50; i++) {
        const pages = await caches.open("skoolix-pages-v2");
        if (await pages.match("/parent")) return;
        await new Promise((r) => setTimeout(r, 200));
      }
      throw new Error("page was not cached");
    });

    await context.setOffline(true);
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Homework to upload" }),
    ).toBeVisible();
    await expect(page.getByText("You are offline.")).toBeVisible();

    await page.goto("/pricing");
    await expect(
      page.getByRole("heading", { name: "No internet right now" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "अभी इंटरनेट नहीं है" }),
    ).toBeVisible();
    await expectAccessible(page);
    await context.setOffline(false);
  });
});
