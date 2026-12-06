// Pass 1: each of the user's components rendered alone on black, as a clip.
// The one-shot world (OneShot.tsx) places these clips on planes in 3D space.
import React from "react";
import { AbsoluteFill } from "remotion";
import { Clocked } from "./Clocked";
import { StreamSearch } from "./ui/stream-search";
import { NeonPulse } from "./ui/neon-pulse";
import { SiriWave } from "./ui/siri-wave";
import { BurnConfirm } from "./ui/burn-confirm";
import { GlassPeaks } from "./ui/glass-peaks";
import { useCurrentFrame, useVideoConfig } from "remotion";

const PROMPT = "make something nobody has seen";
const F = "Inter, Helvetica, Arial, sans-serif";

const Stream: React.FC = () => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  const n = Math.max(0, Math.min(PROMPT.length, Math.floor((t - 0.6) * 16)));
  const fired = React.useRef(false);
  return (
    <Clocked onStep={(tt) => { if (tt >= 3.0 && !fired.current) { fired.current = true; (document.querySelector("form") as HTMLFormElement | null)?.requestSubmit(); } }}>
      <StreamSearch value={PROMPT.slice(0, n)} onChange={() => {}} placeholder="Ask anything" background="#000" />
    </Clocked>
  );
};

export const CLIPS: { id: string; w: number; h: number; dur: number; C: React.FC }[] = [
  { id: "stream", w: 1080, h: 720, dur: 5, C: Stream },
  { id: "think", w: 1080, h: 1080, dur: 5, C: () => <Clocked warm={0.4}><NeonPulse text="THINK" background="#000" /></Clocked> },
  { id: "wave", w: 1080, h: 1080, dur: 5, C: () => <Clocked><AbsoluteFill style={{ background: "#000", alignItems: "center", justifyContent: "center" }}><SiriWave variant="wave" size={1080} className="" style={{ borderRadius: 0 }} /></AbsoluteFill></Clocked> },
  { id: "burn", w: 1080, h: 1080, dur: 6, C: () => (
    <Clocked warm={1.7}>
      <BurnConfirm demo background="#0b0d14" afterBackground="#000" burnMs={2200} restoreMs={600000}
        after={<div style={{ color: "#fff", fontSize: 120, fontWeight: 800, letterSpacing: "-0.05em", fontFamily: F }}>Gone.</div>}>
        <div style={{ color: "#fff", textAlign: "center", fontFamily: F }}>
          <div style={{ fontSize: 30, opacity: 0.6 }}>Manual work</div>
          <div style={{ fontSize: 72, fontWeight: 800, letterSpacing: "-0.04em" }}>The old way?</div>
        </div>
      </BurnConfirm>
    </Clocked>) },
  { id: "peaks", w: 1080, h: 1350, dur: 6, C: () => <Clocked><GlassPeaks headline={["Build", "with AI."]} background="#000" minHeight="100%" /></Clocked> },
];
