// From IrisScroll: a line of text holds a small circle; the circle grows into
// the full-screen image or footage. The Carrier can sit in that circle first.
import React from "react";
import { AbsoluteFill, Img, OffthreadVideo, useVideoConfig } from "remotion";
import { C, EASE, FONT, TYPE } from "../tokens";
import { seg } from "../time";
import { SceneProps } from "./types";

export const IrisReveal: React.FC<SceneProps<{ before: string; after: string; src: string; video?: boolean }>> = ({ t, dur, before, after, src, video }) => {
  const { width, height } = useVideoConfig();
  const px = Math.min(width, height) * TYPE.title;
  const open = EASE.cut(seg(t, dur * 0.35, dur * 0.8));
  const textIn = EASE.out(seg(t, 0, 0.5));
  const r0 = px * 0.42;
  const R = r0 + (Math.hypot(width, height) / 2) * open;
  const media: React.CSSProperties = { width: "100%", height: "100%", objectFit: "cover", transform: `scale(${1.3 - 0.3 * open})` };
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: textIn * (1 - open), fontFamily: FONT.family, fontWeight: FONT.weightHero, fontSize: px, color: C.white, letterSpacing: FONT.tracking }}>
        <div style={{ display: "flex", alignItems: "center", gap: px * 0.3 }}>
          <span>{before}</span>
          <span style={{ width: r0 * 2, height: r0 * 2, display: "inline-block" }} />
          <span>{after}</span>
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ clipPath: `circle(${R}px at 50% 50%)`, opacity: textIn }}>
        {video ? <OffthreadVideo src={src} muted style={media} /> : <Img src={src} style={media} />}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
