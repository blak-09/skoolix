import Image, { type StaticImageData } from "next/image";
import englishTriumph1 from "@/../public/samples/real/english-triumph-1.webp";
import englishTriumph2 from "@/../public/samples/real/english-triumph-2.webp";
import hindiSst1 from "@/../public/samples/real/hindi-sst-1.webp";
import hindiSst2 from "@/../public/samples/real/hindi-sst-2.webp";
import mathsRealNumbers from "@/../public/samples/real/maths-real-numbers.webp";
import mathsWordProblems from "@/../public/samples/real/maths-word-problems.webp";

/**
 * Real notebook pages, shared with permission (no names, roll numbers or school names on them).
 * Labelled as real copies, and clearly not marked by Skoolix.
 */
const FILES: Record<string, StaticImageData> = {
  "hindi-sst-1": hindiSst1,
  "hindi-sst-2": hindiSst2,
  "maths-real-numbers": mathsRealNumbers,
  "maths-word-problems": mathsWordProblems,
  "english-triumph-1": englishTriumph1,
  "english-triumph-2": englishTriumph2,
};

export type RealItem = { file: string; subject: string; alt: string };

export function RealNotebooks({ title, lead, tag, note, items }: { title: string; lead: string; tag: string; note: string; items: RealItem[] }) {
  return (
    <div className="mt-20" aria-labelledby="real-title" role="group">
      <h3 id="real-title" className="text-center font-display text-2xl font-bold text-s-text sm:text-3xl">
        {title}
      </h3>
      <p className="mx-auto mt-3 max-w-2xl text-center text-lg text-s-muted">{lead}</p>
      <ul className="-mx-5 mt-10 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3">
        {items.map((it) => (
          <li key={it.file} className="w-[78%] shrink-0 snap-center sm:w-auto">
            <figure className="s-glass h-full overflow-hidden p-2">
              <div className="relative aspect-[3/4] overflow-hidden rounded-[10px]">
                <Image src={FILES[it.file]} alt={it.alt} placeholder="blur" sizes="(min-width: 1024px) 23rem, (min-width: 640px) 45vw, 78vw" className="size-full object-cover object-top" />
                <span className="absolute left-2 top-2 rounded-full bg-[#14213D]/90 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-white">{tag}</span>
              </div>
              <figcaption className="px-2 pb-1 pt-3 text-base font-semibold text-s-text">{it.subject}</figcaption>
            </figure>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-center text-base text-s-muted">{note}</p>
    </div>
  );
}
