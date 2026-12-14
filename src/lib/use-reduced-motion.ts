"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(cb: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

/**
 * True when the visitor asked for less motion.
 * Safe for server-rendered pages: the first render matches the server (false),
 * then it switches straight after. (motion's own hook answers at once, so the
 * page the browser builds differs from the server's and React redraws everything.)
 */
export function useReducedMotionSafe(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
}
