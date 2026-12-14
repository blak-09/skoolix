import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { forwardRef } from "react";
import { cn } from "@/lib/cn";

export const buttonVariants = cva(
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-md)] font-semibold transition-[background-color,box-shadow,transform,color] duration-150 active:translate-y-px disabled:pointer-events-none disabled:opacity-55 [&_svg]:size-[1.15em] [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        /** The school's colour: the usual main action inside the app. */
        primary: "bg-brand-600 text-white shadow-soft hover:bg-brand-700",
        /** Skoolix orange: the one big action on a page (dark text, because white on orange is too faint). */
        cta: "bg-orange text-navy shadow-soft hover:bg-orange-400",
        secondary: "border border-line-strong bg-surface text-navy shadow-soft hover:border-brand-300 hover:bg-brand-50",
        ghost: "text-navy hover:bg-navy-50",
        danger: "bg-danger text-white shadow-soft hover:brightness-95",
        link: "min-h-0 px-0 text-brand-700 underline-offset-4 hover:underline",
      },
      size: {
        md: "min-h-11 px-4 text-base",
        lg: "min-h-13 px-6 text-lg",
        /** Still 44 px tall for fingers; only the padding is smaller. */
        compact: "min-h-11 px-3 text-sm",
      },
      block: { true: "w-full" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  /** Render the child (e.g. a Link) with button styles. */
  asChild?: boolean;
  loading?: boolean;
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, block, asChild, loading, icon, children, disabled, type = "button", ...props },
  ref,
) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      ref={ref}
      className={cn(buttonVariants({ variant, size, block }), className)}
      disabled={asChild ? undefined : disabled || loading}
      aria-busy={loading || undefined}
      {...(asChild ? {} : { type })}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {loading ? <Loader2 className="animate-spin" aria-hidden /> : icon}
          {children}
        </>
      )}
    </Comp>
  );
});

/** An icon-only button. `label` is read out by screen readers and shown as a tooltip. */
export const IconButton = forwardRef<HTMLButtonElement, Omit<ButtonProps, "children"> & { label: string; children: ReactNode }>(function IconButton(
  { label, className, variant = "ghost", children, ...props },
  ref,
) {
  return (
    <Button ref={ref} variant={variant} aria-label={label} title={label} className={cn("min-w-11 px-0", className)} {...props}>
      {children}
    </Button>
  );
});
