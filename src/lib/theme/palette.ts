/**
 * Skoolix colour palette: the single source of truth for every colour.
 * `scripts/gen-theme-css.mts` turns this into src/app/theme.css, and
 * tests/unit/theme.test.ts checks every theme for 4.5:1 text contrast.
 */

export type Scale = Record<50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900, string>;
export const STOPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900] as const;

function channels(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function hex([r, g, b]: number[]): string {
  return "#" + [r, g, b].map((c) => Math.round(c).toString(16).padStart(2, "0")).join("").toUpperCase();
}
function mix(a: string, b: string, t: number): string {
  const x = channels(a);
  const y = channels(b);
  return hex(x.map((c, i) => c + (y[i] - c) * t));
}

/** A 50–900 scale with the given colour at 600 (the step used behind white text). */
export function scaleFrom(base: string): Scale {
  return {
    50: mix(base, "#FFFFFF", 0.94),
    100: mix(base, "#FFFFFF", 0.87),
    200: mix(base, "#FFFFFF", 0.74),
    300: mix(base, "#FFFFFF", 0.56),
    400: mix(base, "#FFFFFF", 0.34),
    500: mix(base, "#FFFFFF", 0.14),
    600: base.toUpperCase(),
    700: mix(base, "#000000", 0.18),
    800: mix(base, "#000000", 0.36),
    900: mix(base, "#000000", 0.54),
  };
}

/** Fixed Skoolix brand colours (the product's own look). */
export const BRAND = {
  navy: "#14213D",
  teal: "#15707A",
  orange: "#F28C28",
  cream: "#F4F2EA",
  paper: "#FBFBF8",
  body: "#4A5568",
} as const;

/** School themes: a school's colour re-themes the app. "skoolix" is the default. */
export const THEMES = {
  skoolix: { label: "Skoolix teal", base: BRAND.teal },
  navy: { label: "Navy", base: "#1F3461" },
  maroon: { label: "Maroon", base: "#8B1E3F" },
  forest: { label: "Forest", base: "#1F6B43" },
  royal: { label: "Royal blue", base: "#2446B0" },
} as const;
export type ThemeId = keyof typeof THEMES;
export const THEME_IDS = Object.keys(THEMES) as ThemeId[];

export const NAVY = scaleFrom(BRAND.navy);
export const TEAL = scaleFrom(BRAND.teal);
export const ORANGE = scaleFrom("#C96A0E");

/** Status colours: text colour plus a soft background. Text always meets 4.5:1 on its background. */
export const STATUS = {
  success: { fg: "#17663A", bg: "#E5F3EA", border: "#B7DDC4" },
  warning: { fg: "#8A4B00", bg: "#FFF1DC", border: "#F5D29E" },
  danger: { fg: "#B42318", bg: "#FDECEA", border: "#F5C2BC" },
  info: { fg: "#1E4E8C", bg: "#E7EFF9", border: "#BFD3EE" },
} as const;

export const NEUTRAL = {
  ink: "#1B1F2A",
  body: BRAND.body,
  muted: "#5B6475",
  line: "#E2DDCF",
  lineStrong: "#CFC8B5",
  surface: "#FFFFFF",
  paper: BRAND.paper,
  cream: BRAND.cream,
} as const;
