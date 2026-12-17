import Link from "next/link";
import type { ReactNode } from "react";

/** A simple centred page for login: logo, card, nothing else. */
export function PublicFrame({ children }: { children: ReactNode }) {
  return (
    <main id="main" className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-10">
      <Link href="/" className="mb-8 font-display text-2xl font-bold text-navy">
        Skoolix <span className="text-brand-600">AI</span>
      </Link>
      {children}
    </main>
  );
}
