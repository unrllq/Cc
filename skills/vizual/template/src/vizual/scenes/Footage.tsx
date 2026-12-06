// The user's footage. Either full-bleed, or inside a dark-glass frame floating
// on the field (so it belongs to the system instead of being a hard cut).
import React from "react";
import { AbsoluteFill, OffthreadVideo, useVideoConfig } from "remotion";
import { C, EASE } from "../tokens";
import { seg } from "../time";
import { SceneProps } from "./types";

export const Footage: React.FC<SceneProps<{ src: string; framed?: boolean; startFrom?: number; muted?: boolean }>> = ({ t, dur, accent, src, framed, startFrom = 0, muted = true }) => {
  const { width, height } = useVideoConfig();
  const k = EASE.out(seg(t, 0, 0.7));
  const out = EASE.in(seg(t, dur - 0.5, dur));
  if (!framed) return <OffthreadVideo src={src} startFrom={startFrom} muted={muted} style={{ width: "100%", height: "100%", objectFit: "cover" }} />;
  const w = width * 0.84, h = Math.min(height * 0.7, (w * 9) / 16 * (width < height ? 1.9 : 1));
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: w, height: h, borderRadius: 28, overflow: "hidden", border: `1px solid ${C.line}`, boxShadow: `0 40px 120px rgba(0,0,0,0.6), 0 0 80px ${accent}33`, transform: `translateY(${(1 - k) * 80 + out * -40}px) scale(${0.92 + 0.08 * k})`, opacity: k * (1 - out) }}>
        <OffthreadVideo src={src} startFrom={startFrom} muted={muted} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </div>
    </AbsoluteFill>
  );
};
