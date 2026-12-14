import type { Annotation, SheetPage } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { RULE_GAP, RULE_TOP, SHEET_H, SHEET_W } from "@/lib/fixtures/sheet-geometry";

const INK: Record<SheetPage["style"], string> = {
  neat: "#1F3A93",
  cursive: "#23306A",
  rough: "#3B3F4A",
};
const RED = "#D21F1F";

/**
 * A generated "photo" of a handwritten notebook page: lined paper, a margin,
 * handwriting in Caveat (Kalam for Hindi), a slight tilt, and optional red
 * teacher marks. Original artwork, no real child's work.
 */
export function SheetImage({
  page,
  showAnnotations = true,
  activeQ,
  onSelectQ,
  className,
  title,
  crop,
}: {
  page: SheetPage;
  /** Show only part of the sheet (in sheet units), e.g. for small previews. */
  crop?: { x: number; y: number; w: number; h: number };
  showAnnotations?: boolean;
  activeQ?: number | null;
  onSelectQ?: (q: number) => void;
  className?: string;
  /** Accessible description, e.g. "Answer sheet of Aarav, page 1". */
  title: string;
}) {
  const ink = INK[page.style];
  const hand = page.lang === "hi" ? "var(--font-hand-deva), var(--font-deva)" : "var(--font-hand)";
  const rules = Array.from({ length: Math.floor((SHEET_H - RULE_TOP) / RULE_GAP) + 1 }, (_, i) => RULE_TOP + i * RULE_GAP);

  return (
    <svg viewBox={crop ? `${crop.x} ${crop.y} ${crop.w} ${crop.h}` : `0 0 ${SHEET_W} ${SHEET_H}`} className={cn("block h-auto w-full select-none", className)} role="img" aria-label={title}>
      <defs>
        <linearGradient id={`light-${page.id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.5" />
          <stop offset="0.6" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="1" stopColor="#7A6A4F" stopOpacity="0.12" />
        </linearGradient>
        <filter id={`ink-${page.id}`} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed={page.pageNo + page.header.length} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale={page.style === "rough" ? 1.6 : 0.8} />
        </filter>
      </defs>

      {/* desk behind the page */}
      <rect width={SHEET_W} height={SHEET_H} fill="#D8D2C2" />
      <g transform={`rotate(${page.tilt} ${SHEET_W / 2} ${SHEET_H / 2})`}>
        <rect x="14" y="12" width={SHEET_W - 28} height={SHEET_H - 24} rx="4" fill="#FDFBF4" />
        {rules.map((y) => (
          <line key={y} x1="14" x2={SHEET_W - 14} y1={y} y2={y} stroke="#9DB7D8" strokeWidth="1" opacity="0.7" />
        ))}
        <line x1="62" x2="62" y1="12" y2={SHEET_H - 12} stroke="#E79A9A" strokeWidth="1.5" />

        <g filter={`url(#ink-${page.id})`} fill={ink} style={{ fontFamily: hand }}>
          <text x="72" y={RULE_TOP - 22} fontSize="26" opacity="0.9">
            {page.header}
          </text>
          {page.lines.map((l, i) => {
            const active = activeQ != null && l.qNo === activeQ;
            return (
              <g key={i}>
                {active && <rect x="66" y={l.y - 34} width={SHEET_W - 150} height="42" rx="6" fill="#FFE58A" opacity="0.55" />}
                <text
                  x={(l.x ?? 48) + 24}
                  y={l.y - 6}
                  fontSize={page.lang === "hi" ? 26 : page.style === "rough" ? 31 : 30}
                  transform={page.style === "rough" ? `rotate(${(i % 3) - 1} ${l.x ?? 48} ${l.y})` : undefined}
                  letterSpacing={page.style === "cursive" ? "-0.3" : "0.2"}
                >
                  {l.text}
                </text>
              </g>
            );
          })}
        </g>

        {showAnnotations && (
          <g aria-hidden>
            {page.annotations.map((a) => (
              <AnnotationMark key={a.id} a={a} active={activeQ === a.qNo} onSelect={onSelectQ} />
            ))}
          </g>
        )}
        <rect x="14" y="12" width={SHEET_W - 28} height={SHEET_H - 24} rx="4" fill={`url(#light-${page.id})`} pointerEvents="none" />
      </g>
    </svg>
  );
}

function AnnotationMark({ a, active, onSelect }: { a: Annotation; active: boolean; onSelect?: (q: number) => void }) {
  const sw = active ? 4.5 : 3.2;
  const common = {
    stroke: RED,
    strokeWidth: sw,
    fill: "none",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    style: { cursor: onSelect ? "pointer" : undefined },
    onClick: onSelect ? () => onSelect(a.qNo) : undefined,
  };
  const w = a.w ?? 30;
  const h = a.h ?? 30;
  switch (a.kind) {
    case "tick":
      return <path {...common} d={`M${a.x} ${a.y + h * 0.55} L${a.x + w * 0.38} ${a.y + h} L${a.x + w} ${a.y}`} />;
    case "cross":
      return <path {...common} d={`M${a.x} ${a.y} L${a.x + w} ${a.y + h} M${a.x + w} ${a.y} L${a.x} ${a.y + h}`} />;
    case "circle":
      return <ellipse {...common} cx={a.x + w / 2} cy={a.y + h / 2} rx={w / 2 + 6} ry={h / 2} transform={`rotate(-2 ${a.x + w / 2} ${a.y + h / 2})`} />;
    case "note":
      return (
        <text x={a.x} y={a.y} fill={RED} fontSize="21" style={{ fontFamily: "var(--font-hand)", cursor: onSelect ? "pointer" : undefined }} fontWeight={active ? 700 : 400} onClick={onSelect ? () => onSelect(a.qNo) : undefined}>
          {a.text}
        </text>
      );
  }
}
