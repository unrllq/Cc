// node clips.mjs [ids...]  → public/clips/<id>.mp4
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import path from "node:path"; import { enableTailwind } from "@remotion/tailwind-v4";
const ids = process.argv.slice(2);
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), webpackOverride: (c0) => { const c = enableTailwind(c0); return { ...c, resolve: { ...c.resolve, alias: { ...(c.resolve?.alias ?? {}), "@": path.resolve("src") } } }; } });
const opts = { chromiumOptions: { gl: "angle" }, browserExecutable: "/opt/pw-browsers/chromium", timeoutInMilliseconds: 180000 };
for (const id of ids) {
  const t0 = Date.now();
  try {
    const composition = await selectComposition({ serveUrl, id: "clip-" + id, ...opts });
    await renderMedia({ serveUrl, composition, codec: "h264", outputLocation: `public/clips/${id}.mp4`, scale: +(process.env.SCALE ?? 0.5), concurrency: 2, crf: 20, ...opts });
    console.log("ok", id, ((Date.now() - t0) / 1000).toFixed(0) + "s");
  } catch (e) { console.log("FAIL", id, String(e.message).slice(0, 300)); }
}
