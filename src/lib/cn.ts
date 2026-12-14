import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Join class names; later ones win when Tailwind classes clash. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
