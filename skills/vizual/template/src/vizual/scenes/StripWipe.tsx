// From ScrollGallery: media replaces media through 20 horizontal strips that
// grow bottom-up, while each image settles from scale 1.25 to 1.
// Scroll progress is replaced by scene time. Use for "chapters" of footage/photos.
import React from "react";
import { AbsoluteFill, Img, OffthreadVideo } from "remotion";
import { Words } from "../Type";
import { EASE, TYPE } from "../tokens";
import { clamp01, seg } from "../time";
import { SceneProps } from "./types";

type Slide = { src: string; video?: boolean; title?: string };
const STRIPS = 20;

const stripMask = (p: number, speed = 2) => {
  const stops: string[] = [];
  for (let j = 0; j < STRIPS; j++) {
    const fromBottom = STRIPS - j - 1;
    const step = 100 / STRIPS;
    const lower = (fromBottom + 1) * step;
    const delay = (j / STRIPS) * 0.5;
    const adj = clamp01((p - delay) * speed);
    const top = lower - adj * step;
    stops.push(`transparent ${lower - step}%`, `transparent ${top}%`, `black ${top}%`, `black ${lower}%`);
  }
  return `linear-gradient(to bottom, ${stops.join(",")})`;
};

const Media: React.FC<{ s: Slide; scale: number }> = ({ s, scale }) => {
  const st: React.CSSProperties = { width: "100%", height: "100%", objectFit: "cover", transform: `scale(${scale})` };
  return s.video ? <OffthreadVideo src={s.src} muted style={st} /> : <Img src={s.src} style={st} />;
};

export const StripWipe: React.FC<SceneProps<{ slides: Slide[] }>> = ({ t, dur, accent, slides }) => {
  const per = dur / slides.length;
  const trans = Math.min(1.1, per * 0.5);
  return (
    <AbsoluteFill>
      {slides.map((s, i) => {
        const start = i * per;
        const p = i === 0 ? 1 : seg(t, start - trans / 2, start + trans / 2);
        if (p <= 0) return null;
        const scale = 1.25 - 0.25 * EASE.out(seg(t, start - trans / 2, start + per));
        const mask = p >= 1 ? "none" : stripMask(p);
        return (
          <AbsoluteFill key={i} style={{ maskImage: mask, WebkitMaskImage: mask }}>
            <Media s={s} scale={scale} />
            <AbsoluteFill style={{ background: "linear-gradient(to top, rgba(5,6,10,0.75), rgba(5,6,10,0) 45%)" }} />
          </AbsoluteFill>
        );
      })}
      {slides.map((s, i) =>
        s.title ? (
          <AbsoluteFill key={"t" + i} style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: "18%" }}>
            <Words text={s.title} t={t - i * per - 0.2} size={TYPE.title} accent={accent} out={per - 0.5} />
          </AbsoluteFill>
        ) : null,
      )}
    </AbsoluteFill>
  );
};
