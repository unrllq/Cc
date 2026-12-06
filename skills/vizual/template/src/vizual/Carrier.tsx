// The Carrier: one light entity that lives through the whole video.
// It leads the eye, opens and closes every scene, and every transition is
// something the Carrier does (pulse, sweep, dive, morph). Second throughline.
// The body is the dotted orb from MorphOrb, rewritten as a pure function of t.
import React, { useLayoutEffect, useRef } from "react";
import { useVideoConfig } from "remotion";
import { C } from "./tokens";
import { clamp01, rng } from "./time";

const RINGS = 16;
const DOTS = (() => {
  const r = rng(7);
  const out: { x: number; y: number; z: number; u: number; s: number }[] = [];
  for (let k = 0; k < RINGS; k++) {
    const y = 1 - ((k + 0.5) / RINGS) * 2;
    const rad = Math.sqrt(1 - y * y);
    const m = Math.max(4, Math.round(30 * rad));
    for (let j = 0; j < m; j++) {
      const a = (j / m) * Math.PI * 2 + k * 0.35;
      out.push({ x: Math.cos(a) * rad, y, z: Math.sin(a) * rad, u: (1 - y) / 2, s: r() * 6.283 });
    }
  }
  return out;
})();

export type CarrierPose = {
  x: number; // centre, 0..1 of frame width
  y: number; // centre, 0..1 of frame height
  size: number; // diameter as a fraction of the short side
  alpha: number; // 0 hidden .. 1
  assemble: number; // 0 scattered .. 1 a sphere (entrance)
  resolve: number; // 0 thinking white .. 1 resolved in accent colour (payoff)
  vortex: number; // swirl when it collapses into the next scene
  color: string; // accent
};

export const CarrierOrb: React.FC<{ t: number; pose: CarrierPose }> = ({ t, pose }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const { width, height } = useVideoConfig();
  const D = Math.round(Math.min(width, height) * pose.size * 1.7);

  useLayoutEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    ctx.clearRect(0, 0, D, D);
    if (pose.alpha <= 0.002) return;
    const R = D / 3.4;
    const c0 = D / 2;
    const yaw = t * 0.9 + pose.vortex * 1.6;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(0.35), sp = Math.sin(0.35);
    const head = (t * 300) % DOTS.length; // the light travelling around the dots
    const [ar, ag, ab] = [1, 3, 5].map((i) => parseInt(pose.color.slice(i, i + 2), 16));
    const drawn: { x: number; y: number; r: number; a: number; g: number; d: number }[] = [];
    DOTS.forEach((d, n) => {
      const ki = clamp01(pose.assemble * 1.6 - 0.6 * d.u);
      if (ki <= 0.001) return;
      const eo = 1 - Math.pow(1 - ki, 3);
      const x1 = d.x * cy + d.z * sy, z1 = -d.x * sy + d.z * cy;
      const y2 = d.y * cp - z1 * sp, z2 = d.y * sp + z1 * cp;
      const f = 2.8 / (2.8 - z2), depth = (z2 + 1) / 2;
      let ox = x1 * R * eo * f, oy = -y2 * R * eo * f;
      if (pose.vortex > 0.001) {
        const sw = (1 - ki + pose.vortex) * pose.vortex * 2.4, cc = Math.cos(sw), ss = Math.sin(sw);
        [ox, oy] = [ox * cc - oy * ss, ox * ss + oy * cc];
      }
      let dd = Math.abs(n - head);
      if (dd > DOTS.length - dd) dd = DOTS.length - dd;
      const lit = Math.max(0, 1 - dd / 16) ** 2;
      const g = clamp01((pose.resolve * 1.4 - d.u) / 0.4);
      let a = 0.12 + 0.04 * Math.sin(d.s + t * 1.6) + 0.32 * depth * depth + 0.75 * lit * (1 - g) + g * (0.55 + 0.4 * depth);
      a = Math.min(1, a) * eo * pose.alpha;
      drawn.push({ x: c0 + ox, y: c0 + oy, r: (D / 180) * (0.45 + 0.75 * depth) * f + lit * (D / 240), a, g, d: depth });
    });
    drawn.sort((p, q) => p.d - q.d);
    for (const p of drawn) {
      const r = Math.round(235 + (ar - 235) * p.g), gg = Math.round(235 + (ag - 235) * p.g), b = Math.round(235 + (ab - 235) * p.g);
      ctx.fillStyle = `rgba(${r},${gg},${b},${p.a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [t, pose, D]);

  return (
    <div style={{ position: "absolute", left: pose.x * width - D / 2, top: pose.y * height - D / 2, width: D, height: D, pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          inset: "18%",
          borderRadius: "50%",
          background: `radial-gradient(circle, ${pose.color}55 0%, ${pose.color}00 70%)`,
          opacity: pose.alpha * (0.4 + 0.6 * pose.resolve),
          filter: "blur(12px)",
        }}
      />
      <canvas ref={ref} width={D} height={D} style={{ position: "absolute", inset: 0 }} />
    </div>
  );
};

/** Hidden pose, handy as a default. */
export const HIDDEN: CarrierPose = { x: 0.5, y: 0.5, size: 0.18, alpha: 0, assemble: 0, resolve: 0, vortex: 0, color: C.white };
