"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Refresh only while a submitted copy is being processed. Never resubmit the upload. */
export function RefreshChecks() {
  const router = useRouter();
  useEffect(() => {
    let attempts = 0;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      router.refresh();
      if (++attempts >= 24) window.clearInterval(timer);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [router]);
  return null;
}
