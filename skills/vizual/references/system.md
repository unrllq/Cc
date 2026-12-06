# The one-shot system

## World and camera (src/OneShot.tsx)
- Units are CSS px. Frame is 1080×1920; perspective `P = 1200` → an object whose
  depth `d` equals the camera depth shows at 1:1. Distance in front of the camera
  `rel = d - camDepth`; apparent scale = P / (P + rel).
- Objects: `add({ key, x, y, d, rx, ry, rz, s, o, blend, children })`. `x,y` are
  world coordinates (y down), `d` grows away from the start.
- Camera: `CAM` keys `[t, x, y, depth, rotY, rotX, roll]`, interpolated with
  Catmull-Rom, so velocity is continuous. To "hold" on a beat, give two keys a few
  hundred px apart in depth (slow drift) — never identical keys, a dead stop reads
  as a pause button.
- Camera translation is applied per object, rotation on the root. Do not move the
  root by the camera depth: once the root is behind the lens Chrome drops the whole
  3D context and the frame goes black.
- Objects closer than `-0.85 P` are culled, and fade over the last stretch before
  the lens, so passing *through* things looks clean.
- Typical spacing: beats ~1800–2400 px of depth apart; the camera flies a beat
  gap in 1.2–2 s.

## Handoffs (how one beat becomes the next)
Pick one per boundary. The viewer's eye must be able to follow a single object
across it.
- **Pop-out**: parts of the current object detach and become new objects
  (prompt words → bubbles). Spawn at the parent's position, `back` ease on scale.
- **Carry**: objects fly ahead in depth and the camera follows them to the next
  beat.
- **Swallow**: objects converge into the next hero and vanish (scale → 0 at its
  centre); the hero pulses on the last one.
- **Dive-through**: the camera flies through the hero (it scales past the lens and
  is culled); the next world is inside it.
- **Grow-into / morph**: one object interpolates size, radius, colour, content
  into another (reply bubble → agent card: crossfade two faces while the box
  lerps).
- **Collapse**: many objects fly to one point and become one object (cards → one
  card).
- **Burn / dissolve**: the hero destroys itself (BurnConfirm) and what is left is
  the next beat.
- **Rise**: the camera tilts/climbs (y up, rotX) to reveal what was above.
- **Zoom-into-detail**: the camera pushes into a small part of the current object
  until that detail is the whole next world.

## Layers in every beat
1. Hero object: one of his components as a clip plane (`blend: "screen"` on black,
   radial mask so it has no edges).
2. Giant line of type behind or through the hero (depth +300…+600 behind it), so
   objects overlap the type like in the Gen Stars / Brand Brain references.
3. Supporting system objects in front: bubbles, cursors with name tags, cards,
   badges, pills — these are what handoffs are usually made of.

## Timing
- 9:16 film of ~30 s: 6–7 beats, ~3–4 s each including handoff.
- Type lines reveal word/line by line (0.12 s stagger, 0.7 s each), and leave by
  the camera passing them, not by fading out on the spot.
- Key moment of a component (submit, burn, swallow) lands when the camera is
  closest; set clip `at` and `warm` to match.
