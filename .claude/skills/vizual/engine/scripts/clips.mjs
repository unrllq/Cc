// Pass 1. node scripts/clips.mjs [ids...]  -> public/clips/<id>.mp4 (all clips if no ids)
// SCALE=0.5 for drafts (default), SCALE=1 for the final.
import { renderMedia, selectComposition, getCompositions } from "@remotion/renderer";
import { opts, serve } from "./common.mjs";
const serveUrl = await serve();
let ids = process.argv.slice(2);
if (!ids.length) ids = (await getCompositions(serveUrl, opts)).map((c) => c.id).filter((i) => i.startsWith("clip-")).map((i) => i.slice(5));
for (const id of ids) {
  const t0 = Date.now();
  try {
    const composition = await selectComposition({ serveUrl, id: "clip-" + id, ...opts });
    await renderMedia({ serveUrl, composition, codec: "h264", outputLocation: `public/clips/${id}.mp4`, scale: +(process.env.SCALE ?? 0.5), concurrency: 2, crf: 18, ...opts });
    console.log("ok", id, ((Date.now() - t0) / 1000).toFixed(0) + "s");
  } catch (e) { console.log("FAIL", id, String(e.message).slice(0, 300)); }
}
