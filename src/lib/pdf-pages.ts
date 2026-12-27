export class PdfError extends Error {
  constructor(readonly code: "pdf_pages" | "size" | "pdf_unavailable") { super(code); }
}

export async function pdfPages(file: File): Promise<Blob[]> {
  const limit = 4194304;
  if (file.size > limit) throw new PdfError("size");
  const pdf = await import("pdfjs-dist").catch(() => { throw new PdfError("pdf_unavailable"); });
  pdf.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const task = pdf.getDocument({
    data: new Uint8Array(await file.arrayBuffer()), stopAtErrors: true,
    useWasm: false, disableWorkerRendering: true, verbosity: 0,
  });
  const canvas = document.createElement("canvas");
  const pages: Blob[] = [];
  try {
    const doc = await task.promise;
    if (doc.numPages < 1 || doc.numPages > 6) throw new PdfError("pdf_pages");
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const { width, height } = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 1600 / Math.max(width, height) });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      if (!canvas.width || !canvas.height) throw new Error("invalid page");
      await page.render({ canvas, viewport, background: "white" }).promise;
      for (const quality of [0.88, 0.76, 0.64]) {
        const image = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", quality));
        if (image?.size && image.size <= limit / doc.numPages) {
          pages.push(image);
          break;
        }
      }
      page.cleanup();
      if (pages.length !== i) throw new PdfError("size");
    }
    return pages;
  } finally {
    canvas.width = canvas.height = 0;
    await task.destroy();
  }
}
