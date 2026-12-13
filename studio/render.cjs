// STUDIO renderer: headless Chromium, deterministic time, parallel workers.
// node render.cjs JOB_DIR --frames [--from N --to N] [--workers 4]
// node render.cjs JOB_DIR --stills 1.2,5,9.8 [--outdir dir]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');

const argv = process.argv.slice(2);
const job = path.resolve(argv[0]);
const opt = k => { const i = argv.indexOf('--' + k); return i < 0 ? null : argv[i + 1]; };
const has = k => argv.includes('--' + k);

const tl = JSON.parse(fs.readFileSync(path.join(job, 'timeline.json'), 'utf8'));
const words = tl.words ? JSON.parse(fs.readFileSync(path.resolve(job, tl.words), 'utf8')) : [];
const mediaIdx = path.join(job, 'cache', 'media.json');
const media = fs.existsSync(mediaIdx) ? JSON.parse(fs.readFileSync(mediaIdx, 'utf8')) : {};
for (const k in media) media[k].url = 'file://' + path.resolve(job, media[k].path);

const fps = tl.fps || 30, scale = parseFloat(opt('scale') || tl.scale || 4 / 3), q = parseInt(opt('quality') || 95);
const runtime = 'file://' + path.join(__dirname, 'runtime', 'index.html');
const JOB = { timeline: tl, words, media };

async function worker(id, frames, outFn, log) {
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files', '--disable-web-security', '--force-color-profile=srgb', '--font-render-hinting=none'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: scale });
  page.on('pageerror', e => console.log('PAGEERR', e.message));
  page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
  await page.addInitScript(j => { window.__JOB = j; }, JOB);
  await page.goto(runtime);
  await page.evaluate(() => STUDIO.init());
  for (const f of frames) {
    const out = outFn(f);
    if (!has('force') && fs.existsSync(out)) { log(); continue; }
    const t = typeof f === 'number' && !has('stills') ? f / fps : f;
    await page.evaluate(t => STUDIO.render(t), t);
    await page.screenshot({ path: out + '.tmp.jpg', type: 'jpeg', quality: q });
    fs.renameSync(out + '.tmp.jpg', out);
    log();
  }
  await browser.close();
}

(async () => {
  const t0 = Date.now();
  if (has('stills')) {
    const ts = opt('stills').split(',').map(parseFloat);
    const dir = path.resolve(opt('outdir') || path.join(job, 'cache', 'stills'));
    fs.mkdirSync(dir, { recursive: true });
    const W = Math.min(parseInt(opt('workers') || 4), ts.length);
    const chunks = Array.from({ length: W }, (_, i) => ts.filter((_, k) => k % W === i));
    await Promise.all(chunks.map((c, i) => worker(i, c, t => path.join(dir, `s_${t.toFixed(2).padStart(6, '0')}.jpg`), () => {})));
    console.log('stills', ts.length, ((Date.now() - t0) / 1000).toFixed(1) + 's');
    return;
  }
  const dur = tl.duration;
  const from = parseInt(opt('from') || 0), to = parseInt(opt('to') || Math.round(dur * fps));
  const dir = path.join(job, 'cache', 'frames');
  fs.mkdirSync(dir, { recursive: true });
  const all = []; for (let f = from; f < to; f++) all.push(f);
  const W = parseInt(opt('workers') || 4), per = Math.ceil(all.length / W);
  let done = 0, last = 0;
  const log = () => { done++; const now = Date.now(); if (now - last > 5000 || done === all.length) { last = now; const el = (now - t0) / 1000; console.log(`frames ${done}/${all.length}  ${(done / el).toFixed(1)} fps  eta ${((all.length - done) / Math.max(done / el, 0.01)).toFixed(0)}s`); } };
  await Promise.all(Array.from({ length: W }, (_, i) => worker(i, all.slice(i * per, (i + 1) * per), f => path.join(dir, String(f + 1).padStart(5, '0') + '.jpg'), log)));
  console.log('done', ((Date.now() - t0) / 1000).toFixed(1) + 's');
})().catch(e => { console.error(e); process.exit(1); });
