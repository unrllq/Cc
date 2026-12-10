// ADRIANA frame renderer: node run.mjs <url> <outDir> [workers] [frameList]
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(process.env.NODE_PATH ? process.env.NODE_PATH + '/' : import.meta.url);
const { chromium } = require('playwright');
const [,, url, outDir, workersArg='2', list=''] = process.argv;
fs.mkdirSync(outDir, { recursive: true });
const exe = ['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(p => fs.existsSync(p)) || undefined;
const args = ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
async function worker(k, W, frames) {
  const b = await chromium.launch({ executablePath: exe, args });
  const p = await b.newPage({ viewport: { width: 400, height: 400 } });
  p.on('pageerror', e => console.log('[page error]', e.message));
  await p.goto(url);
  await p.waitForFunction(() => window.ready === true, null, { timeout: 120000 });
  const info = await p.evaluate(() => window.setup());
  const mine = (frames || [...Array(info.n).keys()]).filter((_, i) => i % W === k);
  let done = 0; const t0 = Date.now();
  for (const i of mine) {
    const d = await p.evaluate(i => window.frame(i), i);
    fs.writeFileSync(`${outDir}/f${String(i).padStart(5,'0')}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
    done++;
    if (k === 0 && done % 20 === 0) console.log(`[adriana] кадры ~${done * W}/${(frames||[]).length || info.n}  ${((Date.now()-t0)/1000).toFixed(0)}s`);
  }
  await b.close();
  return info;
}
const frames = list ? list.split(',').map(Number) : null;
const W = Math.max(1, +workersArg);
await Promise.all([...Array(W).keys()].map(k => worker(k, W, frames)));
console.log('[adriana] рендер кадров готов');
