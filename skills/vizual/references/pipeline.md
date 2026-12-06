# Pipeline notes and gotchas

Why two passes: several web components share global time (one virtual clock), so
two live components at once would fight. Pass 1 renders each component alone
(`clip-*` compositions → `public/clips/*.mp4`). Pass 2 (`OneShot`) only places
video planes, which is also much faster to iterate on.

Virtual clock (`clock.ts`, `Clocked.tsx`): requestAnimationFrame, performance.now,
Date.now, timers and IntersectionObserver are rewritten (by `prep.py`) to clock
functions. Each frame advances the clock at 60 Hz to the frame's time; rendering
an earlier frame remounts and re-simulates, so cold frames are correct (slower).

Known gotchas (all already handled in the engine — keep them if you rewrite):
- Remotion can't download Chrome in sandboxes: `scripts/common.mjs` uses
  `/opt/pw-browsers/chromium` or `VIZUAL_CHROME`.
- WebGL canvases blank in screenshots → clock.ts forces
  `preserveDrawingBuffer: true`.
- Headless tabs report `document.hidden` → components pause; clock.ts forces
  visible.
- Components styled with Tailwind collapse to 0 height without it → Tailwind v4
  via `@remotion/tailwind-v4` in the bundler config.
- IntersectionObserver-gated components never start → VIO always intersecting.
- Pasted sources have real newlines inside string literals → `fixstr.py`, and
  `/\n/g` regexes split across lines → fixed in `prep.py`.
- 3D world: never translate the root by camera depth (black frames); cull objects
  near the lens.
- Clip planes: a radial mask on every clip hides rectangle edges and demo credit
  text; `blend: "screen"` composites black-background clips over black.
- Render speed: clips ~15–90 s each at 0.5 scale; stills ~20–60 s each (cold
  frames re-simulate). Run long renders in the background.
