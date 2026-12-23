// headless Motion Canvas render: node render.mjs <mcDir> [scene.tsx] -o out.mp4
import fs from 'fs'; import path from 'path'; import { spawn, execSync, execFileSync } from 'child_process'; import { createRequire } from 'module';
const [dir, ...rest] = process.argv.slice(2), oi = rest.indexOf('-o'), out = path.resolve(oi >= 0 ? rest.splice(oi, 2)[1] : 'motion.mp4'), port = 9123;
if (rest[0]) fs.copyFileSync(rest[0], path.join(dir, 'src', 'scene.tsx'));
const { chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright');
fs.rmSync(path.join(dir, 'output'), { recursive: true, force: true });
const v = spawn('node', ['node_modules/vite/bin/vite.js'], { cwd: dir, env: { ...process.env, MC_PORT: String(port) }, stdio: 'ignore' });
let code = 1;
try {
  for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${port}/`); break; } catch { await new Promise(r => setTimeout(r, 300)); } }
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 } }), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(`http://localhost:${port}/?render`);
  const count = () => { const f = path.join(dir, 'output', 'project'); return fs.existsSync(f) ? fs.readdirSync(f).filter(x => x.endsWith('.png')).length : 0; };
  let last = 0, still = 0; for (let i = 0; i < 3600; i++) { await new Promise(r => setTimeout(r, 1000)); const n = count(); if (n === last) still++; else { still = 0; last = n; } if (n && still >= 5) break; if (!n && still > 40) break; }
  await b.close();
  if (!last) throw new Error('кадров нет: ' + errs.slice(0, 3).join(' | '));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '60', '-i', path.join(dir, 'output', 'project', '%06d.png'), '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', '30', '-movflags', '+faststart', out]);
  console.log(`[studio] Motion Canvas: ${last} кадров → ${out}`); code = 0;
} catch (e) { console.error('[studio]', e.message); } finally { v.kill(); }
process.exit(code);
