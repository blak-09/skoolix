"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

export function CopySchoolCode({ code }: { code: string }) {
  const [status, setStatus] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setStatus("Copied");
    } catch {
      setStatus("Select and copy the code manually.");
    }
  }
  const Icon = status === "Copied" ? Check : Copy;
  return <div className="flex flex-wrap items-center gap-3">
    <strong className="select-all font-mono text-2xl tracking-widest">{code}</strong>
    <button type="button" onClick={copy} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-3 text-sm font-bold text-navy hover:bg-teal-50">
      <Icon aria-hidden className="size-4"/>Copy code
    </button>
    <span role="status" className="text-sm">{status}</span>
  </div>;
}
