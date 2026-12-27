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

  test("no private pages are cached for offline visits", async ({ page, context }) => {
    await page.goto("/sign-in");
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.goto("/parent");
    await expect(page).toHaveURL(/\/login/);
    expect(await page.evaluate(async () => Boolean(await caches.match("/parent") || await caches.match("/login")))).toBe(false);
    await context.setOffline(true);
    await page.goto("/parent");
    await expect(page.getByRole("heading", {name:"No internet right now"})).toBeVisible();
    await expectAccessible(page);
  });
});
