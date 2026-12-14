import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * A simple drawn phone around app content (decorative frame; the content inside stays readable).
 * `site` gives it the dark website look: a near-black body with a soft teal glow.
 * The screen stays light, like the real app.
 */
export function PhoneFrame({ children, className, label, site }: { children: ReactNode; className?: string; label?: string; site?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-[2.2rem] p-2",
        site ? "bg-[#03060D] shadow-[0_40px_90px_-30px_rgb(43_184_196/0.45)] ring-1 ring-white/15" : "bg-navy shadow-raised ring-1 ring-black/10",
        className,
      )}
      role={label ? "img" : undefined}
      aria-label={label}
    >
      <div className="site-legacy relative overflow-hidden rounded-[1.8rem] bg-cream text-ink">
        <div className="mx-auto mt-2 h-1.5 w-16 rounded-full bg-navy/15" aria-hidden />
        <div className="px-3.5 pb-4 pt-3">{children}</div>
      </div>
    </div>
  );
}
