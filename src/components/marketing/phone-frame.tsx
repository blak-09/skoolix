import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** A simple drawn phone around app content (decorative frame; the content inside stays readable). */
export function PhoneFrame({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <div className={cn("rounded-[2.2rem] bg-navy p-2 shadow-raised ring-1 ring-black/10", className)} role={label ? "img" : undefined} aria-label={label}>
      <div className="relative overflow-hidden rounded-[1.8rem] bg-cream">
        <div className="mx-auto mt-2 h-1.5 w-16 rounded-full bg-navy/15" aria-hidden />
        <div className="px-3.5 pb-4 pt-3">{children}</div>
      </div>
    </div>
  );
}
