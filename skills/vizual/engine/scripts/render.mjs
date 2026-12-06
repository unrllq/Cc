// node scripts/render.mjs [CompId]  -> out/<CompId>.mp4 (full video)
import { renderMedia, selectComposition } from "@remotion/renderer";
import { opts, serve } from "./common.mjs";
const id = process.argv[2] ?? "OneShot";
const serveUrl = await serve();
const composition = await selectComposition({ serveUrl, id, ...opts });
await renderMedia({ serveUrl, composition, codec: "h264", outputLocation: `out/${id}.mp4`, crf: 18, concurrency: +(process.env.CONCURRENCY ?? 2), scale: +(process.env.SCALE ?? 1), ...opts, onProgress: ({ progress }) => { if (Math.round(progress * 100) % 10 === 0) process.stdout.write(`\r${Math.round(progress * 100)}%`); } });
console.log("\nok out/" + id + ".mp4");
