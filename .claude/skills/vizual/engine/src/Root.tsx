import "./style.css";
import React from "react";
import { Composition } from "remotion";
import { CLIPS } from "./Clips";
import { OneShot, ONESHOT_SECONDS } from "./OneShot";
// OneShot = the film (one 3D world, one camera). clip-* = pass 1: each component alone on black.
export const Root: React.FC = () => (<>
  <Composition id="OneShot" component={OneShot} width={1080} height={1920} fps={30} durationInFrames={Math.round(ONESHOT_SECONDS * 30)} />
  {CLIPS.map((c) => <Composition key={c.id} id={"clip-" + c.id} component={c.C} width={c.w} height={c.h} fps={30} durationInFrames={c.dur * 30} />)}
</>);
