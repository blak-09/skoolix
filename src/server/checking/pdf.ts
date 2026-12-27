import "server-only";
import { execFile } from "node:child_process";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import { promisify } from "node:util";
import { MAX_PAGES, MAX_PAGE_BYTES } from "./upload";

export const MAX_UPLOAD = 4 * 1024 * 1024;
const execute = promisify(execFile);
let rendering = false;

export class PdfFailure extends Error {
  constructor(readonly reason: "pdf_unavailable" | "pdf_invalid" | "pdf_busy" | "pdf_pages") {
    super(reason);
  }
}

// Only fixed arguments and server-generated paths reach Poppler. Do not persist or serve the PDF.
export async function rasterize(data: Buffer): Promise<Buffer[]> {
  if (data.length > MAX_UPLOAD || !data.subarray(0, 5).equals(Buffer.from("%PDF-")) ||
      !data.subarray(-1024).includes("%%EOF")) throw new PdfFailure("pdf_invalid");
  const binary = process.env.SKOOLIX_PDFTOPPM;
  if (!binary || !isAbsolute(binary)) throw new PdfFailure("pdf_unavailable");
  if (rendering) throw new PdfFailure("pdf_busy");
  rendering = true;
  let dir: string | undefined;
  try {
    dir = await mkdtemp(join(tmpdir(), "skoolix-pdf-"));
    // Pass bytes on stdin so the uploaded filename is never trusted.
    const task = execute(binary, ["-f", "1", "-l", String(MAX_PAGES + 1), "-scale-to", "1600",
      "-jpeg", "-jpegopt", "quality=88", "-", "page"], {
      cwd: dir, windowsHide: true, timeout: 15000, maxBuffer: 65536,
      env: { NODE_ENV: process.env.NODE_ENV, SystemRoot: process.env.SystemRoot, TEMP: dir, TMP: dir, HOME: dir, LANG: "C" },
    });
    task.child.stdin?.on("error", () => {}).end(data);
    await task;
    const files = (await readdir(dir)).filter(n => /^page-\d+\.jpg$/.test(n)).sort();
    if (files.length > MAX_PAGES) throw new PdfFailure("pdf_pages");
    if (!files.length) throw new PdfFailure("pdf_invalid");
    const pages: Buffer[] = [];
    for (const file of files) {
      const page = await readFile(join(dir, file));
      if (page.length < 1000 || page.length > MAX_PAGE_BYTES || page[0] !== 255 || page[1] !== 216)
        throw new PdfFailure("pdf_invalid");
      pages.push(page);
    }
    return pages;
  } catch (e) {
    if (e instanceof PdfFailure) throw e;
    throw new PdfFailure((e as NodeJS.ErrnoException).code === "ENOENT" ? "pdf_unavailable" : "pdf_invalid");
  } finally {
    rendering = false;
    if (dir) await rm(dir, { recursive: true, force: true, maxRetries: 2 });
  }
}
