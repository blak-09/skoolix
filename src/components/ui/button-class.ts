/** Button styles, shared by server and client components. 44 px minimum height. */
export function buttonClass(variant: "primary" | "secondary" | "danger" | "ghost" = "primary"): string {
  const base =
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-base font-semibold disabled:cursor-not-allowed disabled:opacity-60";
  return {
    primary: `${base} bg-brand text-white hover:opacity-90`,
    secondary: `${base} border border-navy bg-paper text-navy hover:bg-cream`,
    danger: `${base} bg-danger text-white hover:opacity-90`,
    ghost: `${base} text-navy underline-offset-4 hover:underline`,
  }[variant];
}
