import Image, { type StaticImageData } from "next/image";
import { cn } from "@/lib/cn";
import { PlaceholderTag } from "./section";

/**
 * A picture made from made-up demo data. It always carries a visible "Sample" tag and a
 * full text description, so nobody mistakes it for a real school's data.
 */
export function SampleImage({ src, alt, tag, caption, className, imgClassName, priority, sizes }: { src: StaticImageData; alt: string; tag: string; caption?: string; className?: string; imgClassName?: string; priority?: boolean; sizes?: string }) {
  return (
    <figure className={cn("relative", className)}>
      <Image src={src} alt={alt} priority={priority} sizes={sizes ?? "(min-width: 1024px) 40vw, 90vw"} placeholder="blur" className={cn("h-auto w-full", imgClassName)} />
      <PlaceholderTag className="absolute left-3 top-3 shadow-soft">{tag}</PlaceholderTag>
      {caption && <figcaption className="mt-3 text-sm text-s-muted">{caption}</figcaption>}
    </figure>
  );
}
