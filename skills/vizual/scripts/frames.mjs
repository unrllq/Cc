// Storyboard frames: renders one still in the middle of every beat (plus the
// cut frames if --cuts) and a contact sheet, for the user to approve before
// the full render.
// Run from the project folder:  node ../scripts/frames.mjs [Vertical|Wide] [--cuts]
// (or with an absolute path to this file). Output: out/frames/*.jpg + out/storyboard.jpg
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const compId = process.argv.find((a) => a === "Vertical" || a === "Wide") ?? "Vertical";
const withCuts = process.argv.includes("--cuts");
const gl = process.env.VIZUAL_GL ?? "angle";
// Set VIZUAL_CHROME to a local Chrome/Chromium if Remotion cannot download its own.
const browserExecutable = process.env.VIZUAL_CHROME || null;
const story = JSON.parse(fs.readFileSync(path.join(root, "src/story.json"), "utf8"));
const fps = story.fps ?? 30;

const serveUrl = await bundle({ entryPoint: path.join(root, "src/index.ts") });
const composition = await selectComposition({ serveUrl, id: compId, chromiumOptions: { gl }, browserExecutable });
const outDir = path.join(root, "out/frames");
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const shots = [];
let t = 0;
story.beats.forEach((b, i) => {
  if (withCuts && i > 0) shots.push({ name: `${String(i).padStart(2, "0")}a-cut-${b.id}`, frame: Math.round(t * fps) });
  shots.push({ name: `${String(i).padStart(2, "0")}b-${b.id}`, frame: Math.round((t + b.dur * 0.6) * fps) });
  t += b.dur;
});

for (const s of shots) {
  const output = path.join(outDir, s.name + ".jpg");
  await renderStill({ serveUrl, composition, frame: Math.min(s.frame, composition.durationInFrames - 1), output, imageFormat: "jpeg", jpegQuality: 85, chromiumOptions: { gl }, browserExecutable, scale: 0.5 });
  console.log("frame", s.frame, "→", path.relative(root, output));
}

// Contact sheet with ffmpeg (optional; skipped if ffmpeg is missing).
try {
  const cols = compId === "Vertical" ? Math.min(6, shots.length) : Math.min(3, shots.length);
  const rows = Math.ceil(shots.length / cols);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-pattern_type", "glob", "-i", path.join(outDir, "*.jpg"), "-vf", `scale=${compId === "Vertical" ? 360 : 640}:-1,tile=${cols}x${rows}:padding=8:color=0x05060a`, "-frames:v", "1", path.join(root, "out/storyboard.jpg")]);
  console.log("contact sheet → out/storyboard.jpg");
} catch {
  console.log("(no ffmpeg: skipped contact sheet)");
}
