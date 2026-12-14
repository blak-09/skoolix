import type { QualityCheck } from "@/lib/api/types";

/**
 * The quality gate, run on the phone BEFORE anything is uploaded or checked by AI.
 * A bad photo costs nothing: the parent is asked to retake it straight away.
 * BACKEND: the server repeats a check (never trust only the browser).
 *
 * Measures on a small copy of the photo:
 * - dark:    average brightness too low
 * - blurry:  too little fine detail (variance of the Laplacian edge filter)
 * - cropped: far too small, or a strip rather than a page
 */
export const QUALITY_LIMITS = { minBrightness: 70, minSharpness: 120, minSide: 480, maxAspect: 2.2 } as const;

export function judge(m: { brightness: number; sharpness: number; width: number; height: number }): QualityCheck {
  const dark = m.brightness < QUALITY_LIMITS.minBrightness;
  const blurry = m.sharpness < QUALITY_LIMITS.minSharpness;
  const aspect = Math.max(m.width, m.height) / Math.max(1, Math.min(m.width, m.height));
  const cropped = Math.min(m.width, m.height) < QUALITY_LIMITS.minSide || aspect > QUALITY_LIMITS.maxAspect;
  const score = Math.max(0, Math.min(1, 0.5 * Math.min(1, m.sharpness / (QUALITY_LIMITS.minSharpness * 3)) + 0.5 * Math.min(1, m.brightness / 160)));
  return { dark, blurry, cropped, score: Math.round(score * 100) / 100 };
}

/** Brightness (0–255) and Laplacian variance of a greyscale pixel grid. */
export function measurePixels(gray: Float32Array, w: number, h: number): { brightness: number; sharpness: number } {
  let sum = 0;
  for (let i = 0; i < gray.length; i++) sum += gray[i];
  const brightness = sum / gray.length;
  let n = 0;
  let mean = 0;
  let m2 = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const lap = gray[i - w] + gray[i + w] + gray[i - 1] + gray[i + 1] - 4 * gray[i];
      n++;
      const d = lap - mean;
      mean += d / n;
      m2 += d * (lap - mean);
    }
  }
  return { brightness, sharpness: n > 1 ? m2 / (n - 1) : 0 };
}

/** Check a photo the parent picked. PDFs skip the pixel check (the server checks each page). */
export async function checkPhoto(file: File): Promise<QualityCheck> {
  if (file.type === "application/pdf") return { blurry: false, dark: false, cropped: false, score: 0.8 };
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 400 / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(3, Math.round(bitmap.width * scale));
  const h = Math.max(3, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const gray = new Float32Array(w * h);
  for (let i = 0; i < gray.length; i++) gray[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  const m = measurePixels(gray, w, h);
  const out = judge({ ...m, width: bitmap.width, height: bitmap.height });
  bitmap.close();
  return out;
}

/** Allowed uploads: photos and PDFs up to 10 MB each. */
export const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,application/pdf";
export const MAX_BYTES = 10 * 1024 * 1024;
export const isAllowedFile = (f: File) => ACCEPT.split(",").includes(f.type) && f.size > 0 && f.size <= MAX_BYTES;
