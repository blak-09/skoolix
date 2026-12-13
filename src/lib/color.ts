/** WCAG contrast helpers for school brand colours (PRD 5: 4.5:1 minimum). */

export function isHexColor(v: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(v);
}

function channels(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

function toHex(r: number, g: number, b: number): string {
  return "#" + [r, g, b].map((c) => Math.round(c).toString(16).padStart(2, "0")).join("").toUpperCase();
}

/**
 * The brand colour as used behind white text. If the school's colour is too
 * light for white text, darken it step by step until it reaches 4.5:1.
 */
export function accessibleBrand(hex: string): string {
  if (!isHexColor(hex)) return "#15707A";
  let [r, g, b] = channels(hex);
  let out = toHex(r, g, b);
  for (let i = 0; i < 40 && contrastRatio(out, "#FFFFFF") < 4.5; i++) {
    r *= 0.92;
    g *= 0.92;
    b *= 0.92;
    out = toHex(r, g, b);
  }
  return out;
}
