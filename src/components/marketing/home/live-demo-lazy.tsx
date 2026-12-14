"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { LiveDemoText } from "./live-demo";

const LiveDemo = dynamic(() => import("./live-demo"), { ssr: false, loading: () => <DemoPlaceholder /> });

function DemoPlaceholder() {
  return <div className="min-h-[38rem] animate-pulse rounded-[1.5rem] bg-white/5 lg:min-h-[30rem]" aria-hidden />;
}

/** Loads the live demo's code only when the visitor scrolls near it. */
export function LiveDemoLazy({ text }: { text: LiveDemoText }) {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShow(true);
          io.disconnect();
        }
      },
      { rootMargin: "300px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div ref={ref}>{show ? <LiveDemo text={text} /> : <DemoPlaceholder />}</div>;
}
