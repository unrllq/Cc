// node tools/render.mjs spec.json out.(png|jpg|mp4|webm|mov|_frames/)   — renders stage.html headless
// node tools/render.mjs --previews ids.txt outdir   (512px catalog thumbnails)
// needs: puppeteer-core (npm i puppeteer-core), Chrome (/usr/bin/google-chrome or CHROME env), ffmpeg for video
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const require = (await import('node:module')).createRequire(import.meta.url);
let puppeteer;
for (const p of [process.env.PUPPETEER_PATH, 'puppeteer-core', path.join(process.env.HOME || process.env.USERPROFILE || '', 'props-kit/node_modules/puppeteer-core')]) {
  try { if (p) { puppeteer = require(p); break; } } catch {}
}
if (!puppeteer) { console.error('npm i puppeteer-core  (in the kit folder)'); process.exit(1); }

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  const f = path.join(KIT, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(KIT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, r));
const PORT = server.address().port;
const CHROME = process.env.CHROME || [
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
].find(p => p && fs.existsSync(p));
if (!CHROME) { console.error('Chrome не найден — поставь Chrome или задай CHROME=/путь/к/chrome'); process.exit(1); }
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] });

async function open(spec) {
  const page = await browser.newPage();
  page.on('pageerror', e => console.error('[page error]', e.message));
  page.on('console', m => { if (m.type() === 'error') console.error('[console]', m.text()); });
  await page.setViewport({ width: spec.size?.[0] || 1080, height: spec.size?.[1] || 1080 });
  await page.goto(`http://127.0.0.1:${PORT}/stage.html`);
  await page.waitForFunction('window.READY === true', { timeout: 60000 });
  const info = await page.evaluate(s => window.setup(s), spec);
  return { page, info };
}
const dec = d => Buffer.from(d.split(',')[1], 'base64');

const args = process.argv.slice(2);
try {
  if (args[0] === '--previews') {
    const ids = fs.readFileSync(args[1], 'utf8').split(/\s+/).filter(Boolean);
    fs.mkdirSync(args[2], { recursive: true });
    for (const id of ids) {
      const t0 = Date.now();
      try {
        const { page } = await open({ props: [{ id }], size: [512, 512], bg: '#1c1c21', format: 'jpg', camera: { az: 35, el: 20, pad: 1.05 }, duration: 1 });
        const d = await page.evaluate(() => window.renderAt(0.6));
        fs.writeFileSync(path.join(args[2], id + '.jpg'), dec(d));
        await page.close();
        console.log('ok', id, Date.now() - t0, 'ms');
      } catch (e) { console.log('FAIL', id, e.message); }
    }
  } else {
    const spec = JSON.parse(fs.readFileSync(args[0], 'utf8'));
    const out = args[1];
    const ext = path.extname(out).toLowerCase();
    const { page, info } = await open(spec);
    console.log('scene', JSON.stringify(info));
    if (ext === '.png' || ext === '.jpg') {
      if (ext === '.jpg') spec.format = 'jpg';
      fs.writeFileSync(out, dec(await page.evaluate(t => window.renderAt(t), spec.t ?? 0)));
    } else {
      const fps = spec.fps || 30, n = Math.round((spec.duration || 4) * fps);
      const alpha = spec.bg === 'transparent';
      let ff = null, dir = null;
      if (out.endsWith('/')) { dir = out; fs.mkdirSync(dir, { recursive: true }); }
      else {
        const vc = ext === '.mov' ? ['-c:v', 'prores_ks', '-profile:v', '4444', '-pix_fmt', alpha ? 'yuva444p10le' : 'yuv422p10le']
          : ext === '.webm' ? ['-c:v', 'libvpx-vp9', '-pix_fmt', alpha ? 'yuva420p' : 'yuv420p', '-b:v', '0', '-crf', '28', '-row-mt', '1', '-deadline', 'realtime', '-cpu-used', '5']
          : ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p'];
        ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-i', '-', ...vc, out], { stdio: ['pipe', 'inherit', 'inherit'] });
      }
      for (let i = 0; i < n; i++) {
        const buf = dec(await page.evaluate(t => window.renderAt(t), i / fps));
        if (dir) fs.writeFileSync(path.join(dir, String(i).padStart(5, '0') + '.png'), buf);
        else if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
        if (i % 30 === 0) process.stdout.write(`frame ${i}/${n}\r`);
      }
      if (ff) { ff.stdin.end(); await new Promise(r => ff.on('close', r)); }
    }
    console.log('\nwrote', out);
  }
} finally { await browser.close(); server.close(); }
