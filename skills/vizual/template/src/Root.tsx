import React from "react";
import { Composition } from "remotion";
import { Story, StoryData, storySeconds } from "./Story";
import { FORMATS } from "./vizual/tokens";
import story from "./story.json";

const data = story as StoryData;
const frames = (s: StoryData) => Math.max(1, Math.round(storySeconds(s) * (s.fps ?? 30)));

// One story, two formats: the same beats render 9:16 for Reels/Shorts and 16:9 for YouTube.
export const Root: React.FC = () => (
  <>
    <Composition id="Vertical" component={Story} defaultProps={{ story: data }} width={FORMATS.vertical.width} height={FORMATS.vertical.height} fps={data.fps ?? 30} durationInFrames={frames(data)} />
    <Composition id="Wide" component={Story} defaultProps={{ story: data }} width={FORMATS.wide.width} height={FORMATS.wide.height} fps={data.fps ?? 30} durationInFrames={frames(data)} />
  </>
);
