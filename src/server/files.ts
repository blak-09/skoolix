import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { assertTarget } from "./db/target";

/**
 * Private storage for copy photos (rule 5). The browser never reads it directly:
 * our server checks access with RLS first, then streams the file from here.
 *   - Supabase Storage (private bucket "copies") when SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set.
 *   - Otherwise a folder on this machine (local demo and tests).
 */
export interface FileStore {
  put(path: string, data: Buffer, mime: string): Promise<void>;
  get(path: string): Promise<Buffer>;
  remove(paths: string[]): Promise<void>;
}

/** Paths are made by our server only: "<org uuid>/<kind>/<uuid>/<page>.jpg". */
export const SAFE_PATH = /^[0-9a-f-]{36}\/[a-z0-9/_.-]+$/;
function assertSafe(path: string) {
  if (!SAFE_PATH.test(path) || path.includes("..")) throw new Error("unsafe path");
}

export class LocalFileStore implements FileStore {
  constructor(private root: string) {}
  private full(path: string) {
    assertSafe(path);
    const full = resolve(this.root, path);
    if (!full.startsWith(resolve(this.root))) throw new Error("unsafe path");
    return full;
  }
  async put(path: string, data: Buffer) {
    const full = this.full(path);
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, data, { flag: "wx" });
  }
  async get(path: string) {
    return readFile(this.full(path));
  }
  async remove(paths: string[]) {
    await Promise.all(paths.map((p) => rm(this.full(p), { force: true })));
  }
}

export class SupabaseFileStore implements FileStore {
  constructor(
    private url: string,
    private serviceKey: string,
    private bucket = "copies",
  ) {}
  private obj(path: string) {
    assertSafe(path);
    return `${this.url.replace(/\/$/, "")}/storage/v1/object/${this.bucket}/${path}`;
  }
  private headers(extra: Record<string, string> = {}): Record<string, string> {
    const headers = { apikey: this.serviceKey, ...extra };
    // Only the legacy service_role token is a JWT.
    return this.serviceKey.startsWith("sb_secret_")
      ? headers : { ...headers, authorization: `Bearer ${this.serviceKey}` };
  }
  async put(path: string, data: Buffer, mime: string) {
    const objectUrl = this.obj(path);
    const bucket = await fetch(`${this.url.replace(/\/$/, "")}/storage/v1/bucket/${this.bucket}`, {
      headers: this.headers(), cache: "no-store", redirect: "error",
    });
    if (!bucket.ok || (await bucket.json())?.public !== false) throw new Error("Private bucket required");
    const res = await fetch(objectUrl, { method: "POST", redirect: "error", headers: this.headers({ "content-type": mime, "x-upsert": "false" }), body: new Uint8Array(data) });
    if (!res.ok) throw new Error(`storage put ${res.status}`);
  }
  async get(path: string) {
    const res = await fetch(this.obj(path), { headers: this.headers(), cache: "no-store", redirect: "error" });
    if (!res.ok) throw new Error(`storage get ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  }
  async remove(paths: string[]) {
    if (!paths.length) return;
    paths.forEach(assertSafe);
    const res = await fetch(`${this.url.replace(/\/$/, "")}/storage/v1/object/${this.bucket}`, {
      method: "DELETE",
      redirect: "error",
      headers: this.headers({ "content-type": "application/json" }),
      body: JSON.stringify({ prefixes: paths }),
    });
    if (!res.ok) throw new Error(`storage delete ${res.status}`);
  }
}

const g = globalThis as unknown as { __skoolixFiles?: FileStore };

export function getFileStore(): FileStore {
  if (g.__skoolixFiles) return g.__skoolixFiles;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (process.env.DATABASE_URL) {
    assertTarget(process.env);
    if (!url || !key) throw new Error("Private storage is not configured");
    g.__skoolixFiles = new SupabaseFileStore(url, key);
  } else {
    if (url || key || process.env.SKOOLIX_PROJECT_REF) throw new Error("Incomplete storage configuration");
    if (process.env.NODE_ENV === "production" && process.env.SKOOLIX_DEMO !== "1") throw new Error("file storage is not configured");
    g.__skoolixFiles = new LocalFileStore(process.env.SKOOLIX_FILES_DIR || join(process.cwd(), ".data", "files"));
  }
  return g.__skoolixFiles;
}
