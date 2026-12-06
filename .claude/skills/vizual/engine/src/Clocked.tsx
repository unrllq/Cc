// Wrap any web component: it mounts at virtual time 0 and is advanced to the
// current frame at 60 Hz. Rendering a frame earlier than the clock remounts it.
// `warm` pre-rolls the component (seconds) so the scene opens mid-motion.
// `pointer` scripts a cursor: [seconds, x, y] keys (0..1 of the frame) are
// turned into real pointermove events on whatever element is under them.
import React, { useLayoutEffect, useRef, useState } from "react";
import { continueRender, delayRender, useCurrentFrame, useVideoConfig } from "remotion";
import { advanceTo, clockTime, resetClock } from "./clock";

let generation = 0;
type Key = [number, number, number];

const at = (t: number, keys: Key[]) => {
  if (t <= keys[0][0]) return keys[0];
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) {
    const [t0, x0, y0] = keys[i - 1], [t1, x1, y1] = keys[i];
    const k = (t - t0) / (t1 - t0), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    return [t, x0 + (x1 - x0) * e, y0 + (y1 - y0) * e] as Key;
  }
  return keys[keys.length - 1];
};

export const Clocked: React.FC<{ children: React.ReactNode; warm?: number; pointer?: Key[]; onStep?: (t: number) => void }> = ({ children, warm = 0, pointer, onStep }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const target = (frame / fps + warm) * 1000;
  const [gen, setGen] = useState(() => { resetClock(); return generation; });
  const first = useRef(true);
  const box = useRef<HTMLDivElement>(null);
  if (clockTime() > target + 1) { resetClock(); generation++; }
  useLayoutEffect(() => {
    if (gen !== generation) { setGen(generation); return; }
    const h = delayRender("clock " + frame);
    const step = (now: number) => {
      const t = now / 1000 - warm;
      onStep?.(t);
      if (!pointer || !box.current) return;
      const r = box.current.getBoundingClientRect();
      const [, x, y] = at(t, pointer);
      const cx = r.left + x * r.width, cy = r.top + y * r.height;
      const el = document.elementFromPoint(cx, cy) || box.current;
      el.dispatchEvent(new PointerEvent("pointermove", { clientX: cx, clientY: cy, bubbles: true, pointerType: "mouse", isPrimary: true }));
    };
    const go = () => {
      advanceTo(target, 1000 / 60, step);
      requestAnimationFrame(() => requestAnimationFrame(() => continueRender(h)));
    };
    if (first.current) { first.current = false; setTimeout(go, 300); } else go();
  }, [target, gen, frame]);
  return <div ref={box} style={{ position: "absolute", inset: 0 }} key={gen}>{children}</div>;
};
