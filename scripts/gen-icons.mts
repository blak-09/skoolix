/**
 * Make the PWA and favicon PNGs from public/icons/icon.svg (run: npx tsx scripts/gen-icons.mts).
 * The maskable icon keeps the artwork inside the safe circle Android crops to.
 */
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const svg = readFileSync("public/icons/icon.svg", "utf8");
const outputs: { file: string; size: number; maskable?: boolean }[] = [
  { file: "public/icons/icon-192.png", size: 192 },
  { file: "public/icons/icon-512.png", size: 512 },
  { file: "public/icons/maskable-512.png", size: 512, maskable: true },
  { file: "src/app/apple-icon.png", size: 180, maskable: true },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const o of outputs) {
  await page.setViewportSize({ width: o.size, height: o.size });
  const art = o.maskable
    ? `<div style="width:${o.size}px;height:${o.size}px;background:#14213D;display:grid;place-items:center"><div style="width:${o.size * 0.8}px;height:${o.size * 0.8}px">${svg.replace("<svg ", '<svg width="100%" height="100%" ')}</div></div>`
    : svg.replace("<svg ", `<svg width="${o.size}" height="${o.size}" `);
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${art}</body></html>`,
  );
  await page.screenshot({
    path: o.file,
    omitBackground: !o.maskable,
    clip: { x: 0, y: 0, width: o.size, height: o.size },
  });
}
await browser.close();
console.log("icons written");
