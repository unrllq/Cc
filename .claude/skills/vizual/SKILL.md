---
name: vizual
description: "VIZUAL — visual storytelling motion videos as ONE continuous shot. A single 3D world, a single camera that never cuts, each beat born out of the previous one, built from Sergey's 21st.dev components (StreamSearch, NeonPulse, SiriWave, BurnConfirm, GlassPeaks, WarpCarousel, MascotCards, FluidType, ChromaEntity and more) adapted from websites to video with Remotion. Use this skill whenever the user asks for a motion video, ролик, моушн, рилс, reels, shorts, TikTok, YouTube video, explainer, promo, product video, анимация, раскадровка/storyboard, or wants a story \"показать визуально\", even if they don't say VIZUAL. Also use it when they want to put a glb/fbx 3D model into a video, or to turn one of the 21st components into video. Formats: Instagram 9:16 up to 60 s, YouTube 16:9 long-form. Voiceover only when asked."
---

# VIZUAL

The point of this system is to **tell a story visually**. Not a slideshow of nice
components: one world the viewer travels through, where every new thing grows out of
the thing before it. The user (Sergey) rejected the first version for exactly two
reasons, and they are the two rules everything else serves:

1. **One continuous shot.** Everything lives in one 3D space. One camera flies
   through it on one smooth spline for the whole film. No cuts, no fades to black,
   no "next slide". If you catch yourself writing a transition between scenes, you
   are making the thing he hates.
2. **Every beat is born from the previous one** (or is caused by it). The prompt's
   words *become* bubbles, the bubbles are *swallowed* by the orb, the camera *dives
   through* the orb into the wave, the wave's replies *grow into* cards, the cards
   *collapse* into one card that *burns*, the ash *rises* into the last line.
   Each beat has a physical handoff the viewer can follow with their eyes.

And one taste rule: **no generic "AI" backgrounds** (soft gradient blobs, noise
fields, glows behind everything). He called them "пизда". The world is black, or
one solid saturated colour field; colour comes from objects: stickers, cards,
type, his components.

## Workflow

### 1. Story → handoff chain
Write the story as a chain of beats where each line says what the previous beat
*turns into*. Pick handoffs from `references/system.md` (morph, pop-out, swallow,
dive-through, grow-into, collapse, burn, rise, carry, zoom-into-detail). Each beat
gets: time window, depth in the world (`d`), the hero object (usually one of his
components), the giant line of type, the handoff into the next beat.

Show this chain to the user as a short table before building if the brief is
loose; if the brief is clear, build straight to the storyboard (step 5) — he
reacts better to pictures than to plans.

Copy: English unless asked otherwise. Short, punchy, 1–4 words per giant line
("YOU ASK." / "IT THINKS." / "A CREW THAT NEVER SLEEPS.").

### 2. Pick components
`references/components.md` lists all 29 components: what each looks like, which
already render in video, which story role they fit, and their quirks. Prefer the
verified ones. One hero component per beat; supporting objects (bubbles, cards,
cursors, pills, giant type) come from the system layer in `OneShot.tsx`.

### 3. Set up the engine
```bash
cp -r <skill>/engine ./film && cd film && npm install
```
The engine is a Remotion project: `src/OneShot.tsx` (the world and camera — this is
the file you write the film in), `src/Clips.tsx` (pass 1: each component alone on
black), `src/clock.ts` + `src/Clocked.tsx` (the virtual clock that makes web
components frame-deterministic), `src/ui/` (23 components already adapted).
To adapt another original: `python3 scripts/prep.py <component-file-name>` then
`python3 scripts/fixstr.py` (repairs broken string literals from the chat paste).
Read `references/pipeline.md` before the first render: it holds every
environment gotcha found so far (Chrome path, WebGL screenshots, hidden tabs…).

### 4. Pass 1 — render component clips
Register each hero component in `CLIPS` (`src/Clips.tsx`) with its props, scripted
inputs (typing, pointer paths, `requestSubmit`), and `warm` pre-roll so its key
moment lands where the camera arrives. Then `node scripts/clips.mjs` (draft at
`SCALE=0.5`; final at `SCALE=1`). Check a strip of frames of each clip with ffmpeg
before using it — demo modes often have hidden timing (see components.md).

### 5. Build the world, then storyboard
In `OneShot.tsx`: set `ONESHOT_SECONDS`, write camera keys `CAM`, and `add()`
objects with `x, y, d` (+ optional rotation, scale, opacity, `blend: "screen"` for
clips on black). Animate handoffs by interpolating an object's position/scale/look
between beats — the same object moves, it is not replaced.

Render 12–14 storyboard stills (`node scripts/stills.mjs OneShot <frames…>`, one
per beat plus each handoff midpoint), build the sheet with
`python3 scripts/storyboard.py out/OneShot "<title>" "<caption per frame>"…`, look
at it yourself, fix what's broken, then send it to the user and **wait for
approval or references** before the full render. Describe the chain in Russian,
briefly, in his tone (casual, direct).

### 6. Final render
Re-render clips at `SCALE=1`, then `node scripts/render.mjs OneShot` → `out/OneShot.mp4`.
Music: drop a file in `public/` and add `<Audio>`. Voiceover: only if he asks
(ElevenLabs connector if available; time beats to the voice, not the reverse).

## Formats
- **Reels/Shorts 9:16**, 1080×1920, ≤60 s (aim 25–40 s). Stack composition
  vertically: giant type upper third, hero object centre, supporting bubbles lower
  third — the lower half empties easily, fill it.
- **YouTube 16:9**, 1920×1080, long-form. Still one world: chapters are *zones*
  of the world along the camera path; the camera slows to near-hover inside a zone
  (the spline keeps it drifting) and travels between zones. A small mono chapter
  label may sit in screen space.
- Both from one world: change the composition size and widen x-spread of objects.

## 3D models (glb/fbx)
Render the model as its own clip (pass 1) with `@remotion/three` on black, with
the camera move you need, then place it in the world as a clip plane with
`blend: "screen"` — or, for true parallax, render it with alpha (ProRes 4444 /
PNG sequence) and place it normally. Keep its lighting colour consistent with the
film's palette.

## Visual language
Read `references/style.md` when designing a film: typography, the sticker/bubble
system, cursors with name tags, cards, palette, how his reference boards look,
and what to avoid.
