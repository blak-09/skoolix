/**
 * The fake database, kept in the browser's memory and saved to IndexedDB, so a
 * reload keeps changes until "Reset data". This file disappears when the real
 * backend arrives: only lib/api functions talk to it.
 */
import type { DemoDb, OrgType } from "./types";
import { DB_VERSION } from "@/lib/fixtures/ids";

// The generator is big (question banks, handwriting), so it loads only when data is first needed.
const generate = async (orgType: OrgType) => (await import("@/lib/fixtures/build")).createDemoDb({ orgType });

const DB_NAME = "skoolix-demo";
const STORE = "kv";

let current: DemoDb | null = null;
/** One load at a time per organisation type (a school load must never answer a coaching request). */
const loading = new Map<OrgType, Promise<DemoDb>>();
const listeners = new Set<() => void>();

function hasIdb() {
  return typeof indexedDB !== "undefined";
}

function idb<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB_NAME, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => open.result.close();
    };
  });
}

function key(orgType: OrgType) {
  return `db-${orgType}`;
}

/** The database for this organisation type, created on first use. */
export async function getDb(orgType: OrgType): Promise<DemoDb> {
  if (current && current.org.type === orgType) return current;
  let pending = loading.get(orgType);
  if (!pending) {
    pending = (async () => {
      let db: DemoDb | undefined;
      if (hasIdb()) {
        try {
          db = await idb<DemoDb | undefined>("readonly", (s) => s.get(key(orgType)) as IDBRequest<DemoDb | undefined>);
        } catch {
          db = undefined;
        }
      }
      if (!db || db.version !== DB_VERSION) {
        db = await generate(orgType);
        // Save in the background: the first screen should not wait for storage.
        void persist(db);
      }
      current = db;
      return db;
    })().finally(() => loading.delete(orgType));
    loading.set(orgType, pending);
  }
  return pending;
}

async function persist(db: DemoDb) {
  if (!hasIdb()) return;
  try {
    await idb("readwrite", (s) => s.put(db, key(db.org.type)));
  } catch {
    // Storage full or private mode: the demo still works for this visit.
  }
}

/** Change the database. Every screen re-reads after this. */
export async function mutate<T>(orgType: OrgType, fn: (db: DemoDb) => T): Promise<T> {
  const db = await getDb(orgType);
  const out = fn(db);
  // Save before answering, so a page reload right after a change never loses it.
  await persist(db);
  listeners.forEach((l) => l());
  return out;
}

/** Throw away all changes and start again from the sample data. */
export async function resetDb(orgType: OrgType): Promise<void> {
  current = await generate(orgType);
  await persist(current);
  listeners.forEach((l) => l());
}

/** For tests: start from a known database. */
export function setDbForTests(db: DemoDb | null) {
  current = db;
}

export function onDbChange(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
