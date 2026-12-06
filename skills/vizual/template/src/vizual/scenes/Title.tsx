// Hero statement on the field. Used for hook, turn and CTA beats.
import React from "react";
import { AbsoluteFill } from "remotion";
import { Label, Words } from "../Type";
import { TYPE } from "../tokens";
import { SceneProps } from "./types";

export const Title: React.FC<SceneProps<{ text: string; label?: string; size?: "hero" | "title" }>> = ({ t, dur, accent, text, label, size = "hero" }) => (
  <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 28 }}>
    {label ? <Label text={label} t={t} color={accent} /> : null}
    <Words text={text} t={t - 0.15} size={TYPE[size]} accent={accent} out={dur - 0.45} />
  </AbsoluteFill>
);
