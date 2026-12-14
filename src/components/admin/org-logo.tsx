import type { Organisation } from "@/lib/api";
import { cn } from "@/lib/cn";

const SIZE = { sm: "size-10 text-base", lg: "size-16 text-2xl" } as const;

/**
 * The school's logo, or its initials on the school colour. Decorative: the
 * name is always written next to it. Only PNG, JPEG or WebP data URLs are ever stored.
 */
export function OrgLogo({
  org,
  size = "sm",
  className,
}: {
  org: Pick<Organisation, "logo" | "initials">;
  size?: keyof typeof SIZE;
  className?: string;
}) {
  if (org.logo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- a small data URL the admin uploaded, not a remote image
      <img
        src={org.logo}
        alt=""
        className={cn(
          "shrink-0 rounded-[var(--radius-md)] bg-surface object-contain",
          SIZE[size],
          className,
        )}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-[var(--radius-md)] bg-brand-600 font-display font-bold text-white",
        SIZE[size],
        className,
      )}
    >
      {org.initials}
    </span>
  );
}
