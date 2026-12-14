"use client";

import { useReducedMotionSafe } from "@/lib/use-reduced-motion";
import { motion } from "motion/react";
import type { ReactNode } from "react";

/**
 * Fades and lifts its content once, the first time it scrolls into view.
 * Use below the fold only (never around the main headline: it would delay the first paint).
 * People who ask for less motion see the content straight away.
 */
export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotionSafe();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      transition={{ duration: 0.6, delay, ease: [0.2, 0.7, 0.2, 1] }}
    >
      {children}
    </motion.div>
  );
}
