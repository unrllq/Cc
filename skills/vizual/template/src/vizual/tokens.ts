// VIZUAL design tokens: the single source of truth for every scene.
// Change the look of a video by changing values here, not inside scenes.
import { Easing } from "remotion";

/** Master palette: black, dark glass, spectral light. */
export const C = {
  ink: "#05060a", // the canvas; everything happens on black
  ink2: "#0b0d14", // raised dark surface
  glass: "rgba(255,255,255,0.06)", // glass fill
  glassHi: "rgba(255,255,255,0.12)",
  line: "rgba(255,255,255,0.14)", // hairline borders
  white: "#f4f6ff", // text, the beam, the flash
  dim: "rgba(244,246,255,0.62)", // secondary text
  // spectrum, in order: the light travels through it over a video
  lime: "#3dff6a",
  cyan: "#00d2ff",
  sky: "#09c1ff",
  blue: "#2710ff",
  violet: "#4600ff",
  coral: "#ff725c",
  pink: "#ff4fa3",
  gold: "#ffd23d",
  sheen: "#fff100", // highlight only, never a fill
} as const;

/** The spectrum as an ordered list (GlassPeaks order). Index 0..5. */
export const SPECTRUM = [C.lime, C.cyan, C.sky, C.blue, C.violet, C.coral] as const;

/** One accent per story act: the light "warms up" as the story moves forward. */
export const ACT_ACCENT = {
  hook: C.cyan,
  context: C.sky,
  tension: C.violet,
  turn: C.coral,
  payoff: C.lime,
  cta: C.white,
} as const;
export type Act = keyof typeof ACT_ACCENT;

export const hexToRgb = (hex: string): [number, number, number] => {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

/** One font for the whole video. Load a webfont in Root if wanted; this stack is the fallback. */
export const FONT = {
  family: "Inter, 'Helvetica Neue', Helvetica, Arial, sans-serif",
  mono: "'JetBrains Mono', 'SF Mono', Menlo, monospace",
  weightHero: 700,
  weightBody: 500,
  tracking: "-0.035em",
};

/** Type scale as a fraction of the short side of the frame, so 9:16 and 16:9 share it. */
export const TYPE = { hero: 0.11, title: 0.075, body: 0.04, caption: 0.034, label: 0.022 };

/** The only easings allowed. */
export const EASE = {
  out: Easing.bezier(0.22, 1, 0.36, 1), // entrances
  in: Easing.bezier(0.4, 0, 1, 1), // exits
  io: Easing.bezier(0.65, 0, 0.35, 1), // moves from A to B
  cut: Easing.bezier(0.76, 0, 0.24, 1), // reveals and splits (Aperture)
  lin: (t: number) => t,
};

/** Durations in seconds. Multiply by fps at the call site. */
export const DUR = {
  micro: 0.2, // a word, an icon
  short: 0.4, // an element enters
  mid: 0.7, // a panel moves
  long: 1.2, // a reveal
  pulse: 0.6, // the light-pulse transition, centred on the cut
  hold: 1.4, // minimum time a readable element stays still
};

/** Springs: critically damped by default (no wobble). `liquid` is the only bouncy one (glass). */
export const SPRING = {
  calm: { wn: 8, z: 1 },
  snappy: { wn: 14, z: 1 },
  liquid: { wn: 11.1, z: 0.53 }, // LiquidGlass tab bar
};

export const FORMATS = {
  vertical: { width: 1080, height: 1920, fps: 30, maxSeconds: 60 },
  wide: { width: 1920, height: 1080, fps: 30, maxSeconds: 60 * 30 },
} as const;
export type FormatName = keyof typeof FORMATS;

/** Safe areas (fractions of the frame). Vertical keeps text clear of platform UI. */
export const SAFE = {
  vertical: { top: 0.12, bottom: 0.2, side: 0.07 },
  wide: { top: 0.07, bottom: 0.1, side: 0.06 },
};
