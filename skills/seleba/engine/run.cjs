// node run.cjs URL framelist.txt outdir  — renders listed frames of the SELEBA page with Playwright (SwiftShader WebGL)
const {chromium} = require('playwright'); const fs = require('fs');
(async () => {
  const [, , url, listFile, out] = process.argv;
  const list = fs.readFileSync(listFile, 'utf8').split(',').filter(Boolean).map(Number);
  const opts = {args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']};
  let br; try { br = await chromium.launch(opts); } catch (e) { br = await chromium.launch({...opts, executablePath: '/opt/pw-browsers/chromium'}); }
  const pg = await br.newPage({viewport: {width: 1920, height: 1080}});
  pg.on('pageerror', e => console.error('PAGEERR', e.message)); pg.on('console', m => { if (m.type() === 'error') console.error('CONSOLE', m.text()); });
  await pg.goto(url); await pg.waitForFunction(() => window.loadAll, {timeout: 60000}); await pg.evaluate(() => window.loadAll());
  fs.mkdirSync(out, {recursive: true});
  for (const f of list) {
    const fn = `${out}/${String(f).padStart(5, '0')}.jpg`; if (fs.existsSync(fn)) continue;
    await pg.evaluate(f => window.renderAt(f), f);
    await pg.screenshot({path: fn + '.tmp.jpg', type: 'jpeg', quality: 90, timeout: 120000}); fs.renameSync(fn + '.tmp.jpg', fn);
  }
  await br.close();
})().catch(e => { console.error(e); process.exit(1); });
