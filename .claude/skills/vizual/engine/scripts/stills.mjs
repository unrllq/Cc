// node scripts/stills.mjs <CompId> <frames...>  -> out/<CompId>/NNNNN.jpg  (storyboard frames)
import { renderStill, selectComposition } from "@remotion/renderer";
import fs from "node:fs"; import { opts, serve } from "./common.mjs";
const [id, ...frames] = process.argv.slice(2);
const serveUrl = await serve();
const composition = await selectComposition({ serveUrl, id, ...opts });
fs.mkdirSync("out/" + id, { recursive: true });
for (const f of frames) {
  try { await renderStill({ serveUrl, composition, frame: +f, output: `out/${id}/${String(f).padStart(5, "0")}.jpg`, imageFormat: "jpeg", scale: +(process.env.SCALE ?? 0.4), ...opts }); console.log("ok", f); }
  catch (e) { console.log("FAIL", f, String(e.message).slice(0, 300)); }
}
