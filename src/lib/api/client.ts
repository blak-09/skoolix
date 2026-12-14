/**
 * Every data-layer call goes through `call()`. Today it adds a short delay (like
 * a real network) and honours the demo drawer's forced states. Later the body of
 * each api function becomes a fetch to our own domain, and this stays the same.
 */
import { DEMO } from "@/lib/fixtures/ids";
import type { ForcedState } from "@/lib/demo/settings";
import type { OrgType, Role, Viewer } from "./types";

export class ApiError extends Error {
  constructor(
    public code: "forbidden" | "not_found" | "invalid" | "offline" | "server",
    message?: string,
  ) {
    super(message ?? code);
    this.name = "ApiError";
  }
}

export interface CallContext {
  orgType: OrgType;
  viewer: Viewer;
  forced: ForcedState;
}

let delayRange: [number, number] = [150, 450];
let contextSource: () => CallContext = () => ({
  orgType: "school",
  viewer: { role: "parent", userId: DEMO.parentId, studentId: DEMO.childIds[0] },
  forced: "none",
});

/** The app wires this to the demo drawer; tests set it directly. */
export function configureApi(opts: { delay?: [number, number]; context?: () => CallContext }) {
  if (opts.delay) delayRange = opts.delay;
  if (opts.context) contextSource = opts.context;
}

export function userIdFor(role: Role): string {
  return role === "parent" ? DEMO.parentId : role === "teacher" ? DEMO.teacherId : DEMO.adminId;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Run a data-layer function.
 * `empty` is what the screen gets when the drawer forces the empty state.
 */
export async function call<T>(kind: "read" | "write", fn: (ctx: CallContext) => Promise<T> | T, empty?: () => T): Promise<T> {
  const ctx = contextSource();
  const [lo, hi] = delayRange;
  if (hi > 0) await wait(lo + Math.random() * (hi - lo));
  switch (ctx.forced) {
    case "loading":
      return new Promise<T>(() => {});
    case "error":
      throw new ApiError("server", "Forced error (demo tools)");
    case "offline":
      if (kind === "write") throw new ApiError("offline");
      break;
    case "empty":
      if (kind === "read" && empty) return empty();
      break;
  }
  return fn(ctx);
}

/** A rule the backend will enforce. Here it keeps the fake data honest. */
export function ensure(condition: unknown, code: ApiError["code"] = "forbidden"): asserts condition {
  if (!condition) throw new ApiError(code);
}
