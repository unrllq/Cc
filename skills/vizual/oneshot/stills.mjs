import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path"; import { enableTailwind } from "@remotion/tailwind-v4"; import fs from "node:fs";
const [id, ...frames] = process.argv.slice(2);
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts"), webpackOverride: (c0) => { const c = enableTailwind(c0); return { ...c, resolve: { ...c.resolve, alias: { ...(c.resolve?.alias ?? {}), "@": path.resolve("src") } } }; } });
const opts = { chromiumOptions: { gl: "angle" }, browserExecutable: "/opt/pw-browsers/chromium", timeoutInMilliseconds: 120000 };
const composition = await selectComposition({ serveUrl, id, ...opts });
fs.mkdirSync("out/" + id, { recursive: true });
for (const f of frames) {
  try { await renderStill({ serveUrl, composition, frame: +f, output: `out/${id}/${String(f).padStart(5, "0")}.jpg`, imageFormat: "jpeg", scale: 0.4, onBrowserLog: (l) => console.log("LOG", l.type, String(l.text).slice(0,200)), ...opts }); console.log("ok", f); }
  catch (e) { console.log("FAIL", f, String(e.message).slice(0, 300)); }
}
