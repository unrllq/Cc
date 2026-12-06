// The Light Pulse: the signature transition. A ring of spectral light leaves
// the Carrier, a white flash peaks exactly on the cut, the next scene is
// already there when the light fades. Third throughline: every cut looks the same.
import React from "react";
import { useVideoConfig } from "remotion";
import { C, SPECTRUM } from "./tokens";
import { clamp01 } from "./time";

/** k: progress through the pulse, 0..1; the cut happens at k = 0.5. */
export const LightPulse: React.FC<{ k: number; x: number; y: number; color?: string }> = ({ k, x, y, color = C.cyan }) => {
  const { width, height } = useVideoConfig();
  if (k <= 0 || k >= 1) return null;
  const diag = Math.hypot(width, height);
  const ring = clamp01(k / 0.6); // ring expands over the first 60%
  const R = ring * diag * 1.1;
  const flash = Math.max(0, 1 - Math.abs(k - 0.5) / 0.22) ** 2; // peak on the cut
  const thick = 40 + 180 * ring;
  const stops = SPECTRUM.map((c, i) => `${c} ${(i / (SPECTRUM.length - 1)) * 100}%`).join(",");
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", mixBlendMode: "screen" }}>
      <div
        style={{
          position: "absolute",
          left: x * width - R,
          top: y * height - R,
          width: R * 2,
          height: R * 2,
          borderRadius: "50%",
          background: `radial-gradient(circle, transparent ${Math.max(0, R - thick)}px, ${color} ${R - thick / 2}px, transparent ${R}px)`,
          opacity: (1 - ring) * 0.9,
          filter: "blur(6px)",
        }}
      />
      <div style={{ position: "absolute", inset: 0, background: `conic-gradient(from ${k * 360}deg at ${x * 100}% ${y * 100}%, ${stops}, ${SPECTRUM[0]})`, opacity: flash * 0.35 }} />
      <div style={{ position: "absolute", inset: 0, background: C.white, opacity: flash * 0.85 }} />
    </div>
  );
};
