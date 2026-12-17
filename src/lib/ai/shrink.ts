/**
 * Shrink a page photo on the phone before upload: long side at most 1600 px, JPEG.
 * Smaller uploads are faster on cheap data, stay under the host's size limit, and cost less AI.
 * Re-encoding also drops the camera's EXIF data (location, device).
 */
export async function shrinkPhoto(
  file: File,
  maxSide = 1600,
  quality = 0.82,
): Promise<Blob> {
  const bitmap = await createImageBitmap(file, {
    imageOrientation: "from-image",
  });
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("encode failed"))),
      "image/jpeg",
      quality,
    ),
  );
}

/** Photos the live check takes (PDF and HEIC are not read by every phone browser yet). */
export const LIVE_ACCEPT = "image/jpeg,image/png,image/webp";
