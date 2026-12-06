// Typography: one hero treatment, one caption treatment.
// The word reveal (rise + unblur, staggered) comes from MorphOrb's answer card;
// the light sweep across words comes from DreamyBloom.
import React from "react";
import { useVideoConfig } from "remotion";
import { C, EASE, FONT, TYPE } from "./tokens";
import { bump, clamp01, seg } from "./time";

type WordsProps = {
  text: string;
  t: number; // seconds since the line should start
  size?: number; // fraction of the short side
  stagger?: number; // seconds between words
  out?: number; // seconds at which the line leaves (optional)
  color?: string;
  accent?: string; // colour of the light sweep
  align?: "left" | "center";
  weight?: number;
  maxWidth?: number; // fraction of frame width
};

export const Words: React.FC<WordsProps> = ({ text, t, size = TYPE.title, stagger = 0.06, out, color = C.white, accent = C.cyan, align = "center", weight = FONT.weightHero, maxWidth = 0.86 }) => {
  const { width, height } = useVideoConfig();
  const px = Math.min(width, height) * size;
  const words = text.split(/\s+/).filter(Boolean);
  const total = (words.length - 1) * stagger + 0.45;
  return (
    <div style={{ fontFamily: FONT.family, fontWeight: weight, fontSize: px, lineHeight: 1.02, letterSpacing: FONT.tracking, color, textAlign: align, maxWidth: width * maxWidth, display: "flex", flexWrap: "wrap", justifyContent: align === "center" ? "center" : "flex-start", gap: `0 ${px * 0.24}px` }}>
      {words.map((w, i) => {
        const pin = EASE.out(seg(t, i * stagger, i * stagger + 0.45));
        const pout = out === undefined ? 0 : EASE.in(seg(t, out + i * stagger * 0.5, out + i * stagger * 0.5 + 0.3));
        const sweep = bump(t, total + i * 0.05, total + i * 0.05 + 0.5); // light runs across once the line has landed
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              opacity: pin * (1 - pout),
              transform: `translateY(${(1 - pin) * 0.35 * px - pout * 0.25 * px}px)`,
              filter: `blur(${(1 - pin + pout) * px * 0.08}px)`,
              textShadow: sweep > 0.01 ? `0 0 ${px * 0.25 * sweep}px ${accent}, 0 0 ${px * 0.06 * sweep}px ${C.white}` : "none",
            }}
          >
            {w}
          </span>
        );
      })}
    </div>
  );
};

/** Subtitle / caption line: glass pill, always the same place, always the same style. */
export const Caption: React.FC<{ text: string; t: number; dur: number }> = ({ text, t, dur }) => {
  const { width, height } = useVideoConfig();
  const px = Math.min(width, height) * TYPE.caption;
  const a = EASE.out(seg(t, 0, 0.18)) * (1 - EASE.in(seg(t, dur - 0.15, dur)));
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: height * (width < height ? 0.22 : 0.09), display: "flex", justifyContent: "center", opacity: a }}>
      <div
        style={{
          fontFamily: FONT.family,
          fontWeight: 600,
          fontSize: px,
          color: C.white,
          padding: `${px * 0.35}px ${px * 0.7}px`,
          borderRadius: px * 1.2,
          background: "rgba(10,12,20,0.55)",
          border: `1px solid ${C.line}`,
          backdropFilter: "blur(14px)",
          maxWidth: width * 0.84,
          textAlign: "center",
          transform: `translateY(${(1 - a) * px * 0.4}px)`,
        }}
      >
        {text}
      </div>
    </div>
  );
};

/** Small mono label ("01 / PROBLEM"): chapter markers keep long videos readable. */
export const Label: React.FC<{ text: string; t: number; color?: string }> = ({ text, t, color = C.dim }) => {
  const { width, height } = useVideoConfig();
  const px = Math.min(width, height) * TYPE.label;
  const k = clamp01(t / 0.4);
  return (
    <div style={{ fontFamily: FONT.mono, fontSize: px, letterSpacing: "0.22em", textTransform: "uppercase", color, opacity: k, clipPath: `inset(0 ${(1 - EASE.out(k)) * 100}% 0 0)` }}>{text}</div>
  );
};
