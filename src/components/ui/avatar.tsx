import { cn } from "@/lib/cn";

const COLORS = ["bg-teal-100 text-teal-800", "bg-orange-100 text-orange-800", "bg-navy-100 text-navy-800", "bg-brand-100 text-brand-800"];

/** Initials only: Skoolix never stores student photos. */
export function Avatar({ name, size = "md", className }: { name: string; size?: "sm" | "md" | "lg"; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  const color = COLORS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  return (
    <span aria-hidden className={cn("grid shrink-0 place-items-center rounded-full font-display font-bold", color, size === "sm" ? "size-8 text-xs" : size === "lg" ? "size-14 text-lg" : "size-10 text-sm", className)}>
      {initials}
    </span>
  );
}
