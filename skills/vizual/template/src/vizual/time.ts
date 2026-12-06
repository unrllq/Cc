// Time helpers. Every animated value in VIZUAL is a pure function of time.
// Remotion renders frames in parallel and out of order, so nothing may depend
// on the previous frame (no rAF, no performance.now, no accumulated state).
import { useCurrentFrame, useVideoConfig } from "remotion";
import { SPRING } from "./tokens";

/** Seconds since the start of the current <Sequence>. */
export const useT = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return frame / fps;
};

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 before a, 1 after b, linear between. */
export const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
/** 0 → 1 → 0 bump between a and b, peaking in the middle. */
export const bump = (t: number, a: number, b: number) => Math.sin(Math.PI * seg(t, a, b));

/**
 * Analytic spring step response at time t (seconds), 0 → 1.
 * Replaces stateful spring integrators from web components.
 */
export const springAt = (t: number, { wn, z } = SPRING.calm) => {
  if (t <= 0) return 0;
  if (z >= 1) return 1 - Math.exp(-wn * t) * (1 + wn * t);
  const wd = wn * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * wn * t) * (Math.cos(wd * t) + ((z * wn) / wd) * Math.sin(wd * t));
};

/** Seeded RNG (mulberry32). Use instead of Math.random. */
export const rng = (seed: number) => {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/**
 * A scripted "pointer" for components that reacted to the mouse on the web.
 * Keyframes are [time, x, y] with x, y in 0..1; motion between them is eased.
 */
export const pointerAt = (t: number, keys: [number, number, number][]) => {
  if (t <= keys[0][0]) return { x: keys[0][1], y: keys[0][2] };
  for (let i = 1; i < keys.length; i++) {
    const [t1, x1, y1] = keys[i];
    const [t0, x0, y0] = keys[i - 1];
    if (t <= t1) {
      const k = (t - t0) / (t1 - t0);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      return { x: lerp(x0, x1, e), y: lerp(y0, y1, e) };
    }
  }
  const last = keys[keys.length - 1];
  return { x: last[1], y: last[2] };
};

/**
 * Re-simulate a stateful system from 0 to t with a fixed step.
 * Use for cloth, fluids and springs that cannot be solved analytically.
 * Cost grows with t, so keep such scenes short or memoise per frame.
 */
export function resimulate<S>(t: number, init: () => S, step: (s: S, dt: number, time: number) => void, dt = 1 / 120) {
  const s = init();
  const n = Math.floor(t / dt);
  for (let i = 0; i < n; i++) step(s, dt, i * dt);
  return s;
}
