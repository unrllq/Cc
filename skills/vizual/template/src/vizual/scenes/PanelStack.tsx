// From StackedPanels: up to 22 images stacked in depth; a wave runs through
// the stack (scripted cursor), then the front panel can take the screen.
// Use for: "a lot of work / many cases / an archive" beats.
import React from "react";
import { AbsoluteFill, Img, useVideoConfig } from "remotion";
import { C } from "../tokens";
import { EASE } from "../tokens";
import { pointerAt, seg } from "../time";
import { SceneProps } from "./types";

export const PanelStack: React.FC<SceneProps<{ images: string[]; count?: number }>> = ({ t, dur, accent, images, count = 18 }) => {
  const { width, height } = useVideoConfig();
  const u = Math.min(width, height) / 900;
  const cur = pointerAt(t, [[0, 0, 0.5], [dur * 0.85, 1, 0.5]]);
  const rotY = -42 + (cur.x - 0.5) * 14;
  const intro = EASE.out(seg(t, 0, 0.9));
  const SIGMA = 2.8;
  return (
    <AbsoluteFill style={{ perspective: 900 * u, alignItems: "center", justifyContent: "center" }}>
      <div style={{ transformStyle: "preserve-3d", transform: `rotateY(${rotY}deg) rotateX(18deg) scale(${0.8 + 0.2 * intro})`, width: 0, height: 0, position: "relative" }}>
        {Array.from({ length: count }).map((_, i) => {
          const k = i / (count - 1);
          const w = (200 + k * 80) * u, h = (280 + k * 120) * u;
          const d = Math.abs(i - cur.x * (count - 1));
          const inf = Math.exp(-(d * d) / (2 * SIGMA * SIGMA));
          const appear = EASE.out(seg(t, i * 0.03, i * 0.03 + 0.5));
          return (
            <div
              key={i}
              style={{
                position: "absolute", width: w, height: h, marginLeft: -w / 2, marginTop: -h / 2,
                transform: `translateZ(${(i - (count - 1)) * 42 * u}px) translateY(${-inf * 70 * u + (1 - appear) * 120 * u}px) scaleY(${0.35 + inf * 0.65})`,
                transformOrigin: "bottom center", opacity: (0.25 + k * 0.75) * appear, borderRadius: 14 * u, overflow: "hidden",
                border: `1px solid rgba(255,255,255,${0.08 + k * 0.22})`, boxShadow: inf > 0.6 ? `0 0 ${40 * u * inf}px ${accent}66` : "none", background: C.ink2,
              }}
            >
              <Img src={images[i % images.length]} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              <div style={{ position: "absolute", inset: 0, background: `linear-gradient(135deg, ${accent}55, transparent 60%)`, mixBlendMode: "screen" }} />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
