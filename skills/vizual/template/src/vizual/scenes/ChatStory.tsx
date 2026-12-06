// From MessageScroller: a conversation told message by message, in dark glass.
// Messages stack from the bottom, so older ones scroll up and fade under the mask.
// Use for: testimonials, "client asked / we answered", AI dialogs, DMs.
import React from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { C, EASE, FONT, TYPE } from "../tokens";
import { seg } from "../time";
import { SceneProps } from "./types";

type Msg = { from: "me" | "them"; text: string };

export const ChatStory: React.FC<SceneProps<{ messages: Msg[] }>> = ({ t, dur, accent, messages }) => {
  const { width, height } = useVideoConfig();
  const px = Math.min(width, height) * TYPE.body;
  const gap = (dur - 0.8) / messages.length;
  const shown = messages.map((_, i) => EASE.out(seg(t, 0.3 + i * gap, 0.3 + i * gap + 0.45)));
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: Math.min(width * 0.86, px * 22), height: height * 0.6, overflow: "hidden", position: "relative", maskImage: "linear-gradient(to bottom, transparent, black 18%, black 100%)" }}>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, display: "flex", flexDirection: "column", gap: px * 0.6 }}>
          {messages.map((m, i) => {
            const s = shown[i];
            if (s <= 0) return null;
            const me = m.from === "me";
            return (
              <div key={i} style={{ alignSelf: me ? "flex-end" : "flex-start", maxWidth: "80%", opacity: s, transform: `translateY(${(1 - s) * px}px) scale(${0.96 + 0.04 * s})`, filter: `blur(${(1 - s) * 6}px)` }}>
                <div style={{ fontFamily: FONT.family, fontWeight: FONT.weightBody, fontSize: px, lineHeight: 1.3, color: C.white, padding: `${px * 0.5}px ${px * 0.8}px`, borderRadius: px * 1.1, background: me ? `linear-gradient(135deg, ${accent}cc, ${accent}66)` : C.glassHi, border: `1px solid ${C.line}`, backdropFilter: "blur(16px)" }}>{m.text}</div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
