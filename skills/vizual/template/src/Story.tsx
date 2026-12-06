// The director. Reads a story (beats) and builds the video so that the three
// throughlines run across every scene: the Backdrop never cuts, the Carrier
// travels from beat to beat, and every cut is a Light Pulse from the Carrier.
import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Backdrop, BackdropState } from "./vizual/Backdrop";
import { CarrierOrb, CarrierPose } from "./vizual/Carrier";
import { LightPulse } from "./vizual/LightPulse";
import { Caption } from "./vizual/Type";
import { ACT_ACCENT, Act, C, DUR, EASE } from "./vizual/tokens";
import { clamp01, lerp, seg } from "./vizual/time";
import { Title } from "./vizual/scenes/Title";
import { StripWipe } from "./vizual/scenes/StripWipe";
import { FlutedGlass } from "./vizual/scenes/FlutedGlass";
import { PanelStack } from "./vizual/scenes/PanelStack";
import { IrisReveal } from "./vizual/scenes/IrisReveal";
import { ChatStory } from "./vizual/scenes/ChatStory";
import { VoiceWave } from "./vizual/scenes/VoiceWave";
import { Footage } from "./vizual/scenes/Footage";
import { ModelShot } from "./vizual/scenes/ModelShot";

// Register every scene here. Adapted 21st components go in scenes/ and get a name.
export const SCENES: Record<string, React.FC<any>> = { Title, StripWipe, FlutedGlass, PanelStack, IrisReveal, ChatStory, VoiceWave, Footage, ModelShot };

export type CarrierKey = { x: number; y: number; size?: number; hidden?: boolean };
export type Beat = {
  id: string;
  act: Act;
  scene: keyof typeof SCENES | string;
  dur: number; // seconds
  props?: Record<string, unknown>;
  carrier?: CarrierKey; // where the Carrier waits during this beat
  caption?: string;
  backdrop?: { energy?: number; dots?: number };
  cut?: "pulse" | "none"; // how this beat is entered (default: pulse)
};
export type StoryData = {
  title: string;
  fps?: number;
  music?: string; // file in public/
  voice?: string; // file in public/
  beats: Beat[];
};

/** Resolve "file.jpg" to staticFile, leave URLs alone, recursively through props. */
const resolveAssets = (v: unknown): unknown => {
  if (typeof v === "string") return /\.(png|jpe?g|webp|gif|mp4|mov|webm|glb|gltf|mp3|wav|m4a)$/i.test(v) && !/^(https?:|data:|\/)/.test(v) ? staticFile(v) : v;
  if (Array.isArray(v)) return v.map(resolveAssets);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolveAssets(x)]));
  return v;
};

export const storySeconds = (s: StoryData) => s.beats.reduce((a, b) => a + b.dur, 0);

export const Story: React.FC<{ story: StoryData }> = ({ story }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const T = frame / fps;
  const starts: number[] = [];
  story.beats.reduce((a, b) => (starts.push(a), a + b.dur), 0);
  const idx = Math.max(0, starts.findIndex((s, i) => T >= s && T < s + story.beats[i].dur));
  const i = T >= storySeconds(story) ? story.beats.length - 1 : idx;
  const beat = story.beats[i];
  const local = T - starts[i];
  const prev = story.beats[Math.max(0, i - 1)];
  const accent = ACT_ACCENT[beat.act];

  // Carrier: glides from the previous beat's key to this one's over the first 0.9 s.
  const key = (b: Beat): Required<CarrierKey> => ({ x: b.carrier?.x ?? 0.5, y: b.carrier?.y ?? 0.5, size: b.carrier?.size ?? 0.16, hidden: !!b.carrier?.hidden });
  const ka = key(prev), kb = key(beat);
  const m = i === 0 ? 1 : EASE.io(seg(local, 0, 0.9));
  const toNext = story.beats[i + 1] ? seg(local, beat.dur - 0.5, beat.dur) : 0; // collapse before the next cut
  const pose: CarrierPose = {
    x: lerp(ka.x, kb.x, m),
    y: lerp(ka.y, kb.y, m),
    size: lerp(ka.size, kb.size, m) * (1 + 0.35 * toNext),
    alpha: kb.hidden ? 1 - m : ka.hidden ? m : 1,
    assemble: i === 0 ? EASE.out(seg(local, 0, 1.2)) : 1,
    resolve: beat.act === "payoff" || beat.act === "cta" ? EASE.out(seg(local, 0.2, 1.2)) : 0,
    vortex: toNext,
    color: accent,
  };

  // Light pulse centred on every beat boundary that uses it.
  let pulseK = 0;
  let pulseColor = accent;
  starts.forEach((s, j) => {
    if (j === 0 || story.beats[j].cut === "none") return;
    const k = (T - (s - DUR.pulse / 2)) / DUR.pulse;
    if (k > 0 && k < 1) {
      pulseK = k;
      pulseColor = ACT_ACCENT[story.beats[j].act];
    }
  });
  const flash = Math.max(0, 1 - Math.abs(pulseK - 0.5) / 0.22) ** 2 * (pulseK > 0 ? 1 : 0);

  const bstate = (b: Beat) => ({ energy: b.backdrop?.energy ?? 0.35, dots: b.backdrop?.dots ?? 0.35 });
  const ba = bstate(prev), bb = bstate(beat);
  const backdrop = (): BackdropState => ({
    energy: lerp(ba.energy, bb.energy, m) + 0.4 * flash,
    dots: lerp(ba.dots, bb.dots, m),
    accent,
    accent2: ACT_ACCENT[prev.act],
    focus: [pose.x, 1 - pose.y],
    flash: flash * 0.3,
  });

  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <Backdrop state={backdrop} />
      {story.beats.map((b, j) => {
        const Scene = SCENES[b.scene];
        if (!Scene) throw new Error(`Unknown scene "${b.scene}" in beat ${b.id}`);
        return (
          <Sequence key={b.id} from={Math.round(starts[j] * fps)} durationInFrames={Math.round(b.dur * fps)} name={`${b.id} · ${b.scene}`}>
            <SceneWrap beat={b} Scene={Scene} />
          </Sequence>
        );
      })}
      <CarrierOrb t={T} pose={pose} />
      <LightPulse k={pulseK} x={pose.x} y={pose.y} color={pulseColor} />
      {beat.caption ? <Caption text={beat.caption} t={local} dur={beat.dur} /> : null}
      {story.music ? <Audio src={staticFile(story.music)} volume={(f) => (story.voice ? 0.35 : 0.8) * clamp01(f / fps / 1) * clamp01((storySeconds(story) - f / fps) / 1.5)} /> : null}
      {story.voice ? <Audio src={staticFile(story.voice)} /> : null}
    </AbsoluteFill>
  );
};

const SceneWrap: React.FC<{ beat: Beat; Scene: React.FC<any> }> = ({ beat, Scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const props = resolveAssets(beat.props ?? {}) as Record<string, unknown>;
  return <Scene {...props} t={frame / fps} dur={beat.dur} accent={ACT_ACCENT[beat.act]} />;
};
