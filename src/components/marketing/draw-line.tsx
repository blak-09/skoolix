"use client";

import { useReducedMotionSafe } from "@/lib/use-reduced-motion";
import { motion } from "motion/react";
import { cn } from "@/lib/cn";

/**
 * A connecting line that draws itself once when it scrolls into view.
 * Horizontal from md up, vertical on phones. Decorative only.
 */
export function DrawLine({ className }: { className?: string }) {
  const reduce = useReducedMotionSafe();
  const line =
    "bg-[linear-gradient(var(--dir),var(--s-grad-from),var(--s-grad-to))]";
  return (
    <div aria-hidden className={cn("pointer-events-none absolute", className)}>
      {reduce ? (
        <div
          className={cn("size-full [--dir:180deg] md:[--dir:90deg]", line)}
          style={{ opacity: 0.7 }}
        />
      ) : (
        <motion.div
          className={cn(
            "size-full origin-top [--dir:180deg] md:origin-left md:[--dir:90deg]",
            line,
          )}
          initial={{ clipPath: "inset(0 100% 100% 0)" }}
          whileInView={{ clipPath: "inset(0 0% 0% 0)" }}
          viewport={{ once: true, margin: "0px 0px -15% 0px" }}
          transition={{ duration: 1.4, ease: [0.2, 0.7, 0.2, 1] }}
          style={{ opacity: 0.7 }}
        />
      )}
    </div>
  );
}
