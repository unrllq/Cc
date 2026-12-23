// UNRL STUDIO bridge: reuses the kit's own render.html (Adriana / Lizie) in two modes.
//  bake: every frame's pose, morphs, camera and lights -> baked.glb + cam.json   (no pixels are drawn)
//  post: raw PNGs from Blender / Godot -> background, subtitles, fx -> JPG frames (same look rules as the old engine)
// node bridge.mjs bake|post <kitDir> <cacheDir> <jobRel> <workDir> [frameList|-] [workers]
import fs from 'fs'; import path from 'path'; import http from 'http'; import { createRequire } from 'module'; import { execSync } from 'child_process';
const NM = process.env.STUDIO_NODE_MODULES;
const req = createRequire(NM + '/x.js');
let chromium; try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { ({ chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright')); }
const [,, mode, KIT, CACHE, jobRel, WORK, list = '-', workersArg = '3'] = process.argv;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg' };
const patch = s => {
  const n0 = s.length;
  s = s.replaceAll('drawImage(renderer.domElement,', 'drawImage((window.__img||renderer.domElement),')
    .replace('model=g.scene;scene.add(model)', 'window.__gltf=g;model=g.scene;scene.add(model)')
    .replace(/window\.ready\s*=\s*true/, `window.__g=()=>({THREE,scene,camera,plan,renderer,composer:typeof composer==='undefined'?null:composer,
      gltf:window.__gltf||adr.gltf,isAdr:typeof adr!=='undefined',head:typeof adr!=='undefined'&&adr?()=>adr.headPosition(new THREE.Vector3()):()=>basis().mid,eyeDist:typeof eyeDist==='undefined'?null:eyeDist});window.ready=true`);
  s = s.replace('lookAt:camera.position,', 'lookAt:camera.position,arkit:F.ak,');
  if (s.length === n0 || !s.includes('window.__g=')) throw new Error('render.html кита изменился: мост не нашёл точки подключения');
  return s;
};
const server = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]); let f;
  if (u.startsWith('/raw/')) f = path.join(WORK, 'raw', u.slice(5));
  else if (u.startsWith('/kit/')) f = path.join(KIT, u.slice(5));
  else f = path.join(CACHE, u);
  if (u === '/kit/assets/body.json' && process.env.STUDIO_BODY) f = process.env.STUDIO_BODY;   // kit moves + own moves
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  if (u === '/kit/engine/render.html') return r.end(patch(fs.readFileSync(f, 'utf8')));
  fs.createReadStream(f).pipe(r);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/kit/engine/render.html?job=/${jobRel}`;
const exe = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(p => fs.existsSync(p));
async function open() {
  const b = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 400, height: 400 } });
  p.on('pageerror', e => console.log('[page error]', e.message));
  await p.goto(url); await p.waitForFunction(() => window.ready === true, null, { timeout: 120000 });
  const info = await p.evaluate(() => window.setup());
  await p.evaluate(() => { const g = window.__g(); g.renderer.render = () => {}; if (g.composer) g.composer.render = () => {}; });
  return { b, p, info };
}
if (mode === 'bake') await bake(); else await post();
server.close();

async function bake() {
  const { b, p, info } = await open();
  const frames = list === '-' ? [...Array(info.n).keys()] : list.split(',').map(Number);
  await p.evaluate(() => {
    const g = window.__g(), A = g.gltf.parser.associations; window.__N = []; window.__M = []; window.__hidden = [];
    A.forEach((v, o) => {
      if (!o.isObject3D) return;
      if (v.nodes !== undefined) window.__N.push({ i: v.nodes, o, t: [], r: [], s: [] });
      if (o.isMesh) { const n = v.nodes ?? A.get(o.parent)?.nodes; if (!o.visible) window.__hidden.push(n); if (o.morphTargetInfluences && !window.__M.some(m => m.i === n)) window.__M.push({ i: n, o, w: [] }); }
    });
    window.__C = []; window.__legs = []; g.scene.traverse(o => { if (o.isSkinnedMesh && /Skin_Leg/.test(o.material.name || '')) window.__legs.push(o); });
    const vv = new g.THREE.Vector3(); window.__low = () => { let y = 1e9; for (const o of window.__legs) { const n = o.geometry.attributes.position.count; for (let k = 0; k < n; k += 5) { o.getVertexPosition(k, vv).applyMatrix4(o.matrixWorld); if (vv.y < y) y = vv.y; } } return y; };
    window.__step = i => {
      window.frame(i); const T = g.THREE; g.scene.updateMatrixWorld(true); g.camera.updateMatrixWorld(true);
      for (const n of window.__N) { n.t.push(...n.o.position.toArray()); n.r.push(...n.o.quaternion.toArray()); n.s.push(...n.o.scale.toArray()); }
      for (const m of window.__M) m.w.push(...m.o.morphTargetInfluences);
      const L = []; g.scene.traverse(o => { if (o.isDirectionalLight) L.push({ p: o.getWorldPosition(new T.Vector3()).toArray(), t: o.target.getWorldPosition(new T.Vector3()).toArray(), c: o.color.toArray(), i: o.intensity }); });
      const h = g.head(); window.__C.push({ i, low: g.isAdr ? window.__low() : 0, m: g.camera.matrixWorld.toArray(), fov: g.camera.fov, focus: h.distanceTo(g.camera.position), head: h.toArray(), L });
    };
  });
  const t0 = Date.now();
  for (let k = 0; k < frames.length; k += 60) { await p.evaluate(fs => { for (const i of fs) window.__step(i); }, frames.slice(k, k + 60)); console.log(`[studio] поза ${Math.min(k + 60, frames.length)}/${frames.length}  ${((Date.now() - t0) / 1000).toFixed(0)}s`); }
  const meta = await p.evaluate(() => {
    const g = window.__g(), T = g.THREE, hemi = []; g.scene.traverse(o => { if (o.isHemisphereLight) hemi.push(o.color.toArray(), o.groundColor.toArray(), o.intensity); });
    const S = g.gltf.scene; return { root: S.matrixWorld.toArray(), eyeDist: g.isAdr ? null : g.eyeDist, floor: g.isAdr, hidden: window.__hidden, hemi, exposure: g.renderer.toneMappingExposure, cams: window.__C, W: g.plan.W, H: g.plan.H, fps: g.plan.fps, opts: g.plan.opts, scene: g.plan.scene || null };
  });
  const enc = `a=>{const u=new Uint8Array(new Float32Array(a).buffer);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)}`;
  const dec = s => { const u = Buffer.from(s, 'base64'); return new Float32Array(u.buffer.slice(u.byteOffset, u.byteOffset + u.length)); };
  const N = await p.evaluate(e => { const f = eval(e); return window.__N.map(n => ({ i: n.i, t: f(n.t), r: f(n.r), s: f(n.s) })); }, enc);
  const M = await p.evaluate(e => { const f = eval(e); return window.__M.map(n => ({ i: n.i, w: f(n.w), k: n.o.morphTargetInfluences.length })); }, enc);
  await b.close();
  const { NodeIO } = await import(path.join(NM, '@gltf-transform/core/dist/index.modern.js')).catch(() => req('@gltf-transform/core'));
  const { ALL_EXTENSIONS } = req('@gltf-transform/extensions'), { dequantize } = req('@gltf-transform/functions'), { MeshoptDecoder } = req('meshoptimizer');
  await MeshoptDecoder.ready;
  const C = req('@gltf-transform/core');
  const io = new C.NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const glb = path.join(KIT, 'assets', fs.readdirSync(path.join(KIT, 'assets')).find(f => f.endsWith('.glb')));
  const doc = await io.read(glb); await doc.transform(dequantize());
  const R = doc.getRoot(), nodes = R.listNodes(), buf = R.listBuffers()[0];
  R.listAnimations().forEach(a => { a.listChannels().forEach(c => c.dispose()); a.listSamplers().forEach(s => s.dispose()); a.dispose(); });
  for (const i of meta.hidden) nodes[i].setMesh(null);
  const n = frames.length, K = Math.max(n, 2), pad = (a, c) => { if (n > 1) return a; const o = new Float32Array(c * 2); o.set(a); o.set(a, c); return o; };
  const time = doc.createAccessor().setType('SCALAR').setArray(Float32Array.from({ length: K }, (_, i) => i / meta.fps)).setBuffer(buf);
  const anim = doc.createAnimation('take'), joints = new Set(R.listSkins().flatMap(s => s.listJoints()));
  const add = (node, pathName, type, arr, c) => {
    const a = pad(arr, c); let vary = false; for (let i = c; i < a.length && !vary; i++) if (Math.abs(a[i] - a[i % c]) > 1e-6) vary = true;
    const setter = { translation: 'setTranslation', rotation: 'setRotation', scale: 'setScale', weights: 'setWeights' }[pathName];
    if (joints.has(node)) {                                                                    // bones keep the kit's bind pose as rest: Unreal / Cascadeur / import-anim need it
      const r0 = node['get' + setter.slice(3)](); if (!vary && r0.every((v, i) => Math.abs(v - a[i]) < 1e-5)) return;
    } else { node[setter](Array.from(a.slice(0, c))); if (!vary) return; }
    const s = doc.createAnimationSampler().setInput(time).setOutput(doc.createAccessor().setType(type).setArray(a).setBuffer(buf)).setInterpolation('LINEAR');
    anim.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(pathName).setSampler(s));
  };
  for (const x of N) { const nd = nodes[x.i]; const r = dec(x.r); for (let i = 4; i < r.length; i += 4) { if (r[i] * r[i - 4] + r[i + 1] * r[i - 3] + r[i + 2] * r[i - 2] + r[i + 3] * r[i - 1] < 0) for (let j = 0; j < 4; j++) r[i + j] *= -1; }
    add(nd, 'translation', 'VEC3', dec(x.t), 3); add(nd, 'rotation', 'VEC4', r, 4); add(nd, 'scale', 'VEC3', dec(x.s), 3); }
  for (const x of M) if (!meta.hidden.includes(x.i)) add(nodes[x.i], 'weights', 'SCALAR', dec(x.w), x.k);
  // everything in metres: Lizie's rig is in its own units, so bring the eye distance to 6.2 cm
  const U = meta.eyeDist ? .062 / meta.eyeDist : 1; meta.unit = U;
  const root = doc.createNode('StudioRoot').setMatrix(meta.root.map((v, i) => i % 4 === 3 ? v : v * U));
  const sc = R.listScenes()[0]; for (const c of sc.listChildren()) { sc.removeChild(c); root.addChild(c); } sc.addChild(root);
  { // floor follows the lowest foot (clips hover a little); the window keeps jumps as jumps
    const q = meta.cams, lo = q.map(c => c.low), near = (k, w) => q.map((c, j) => j).filter(j => Math.abs(q[j].i - q[k].i) <= w);
    const mn = lo.map((_, k) => Math.min(...near(k, 22).map(j => lo[j]))); q.forEach((c, k) => { const n = near(k, 15); c.low = Math.max(-.05, Math.min(.35, n.reduce((a, j) => a + mn[j], 0) / n.length)); });
  }
  for (const c of meta.cams) { for (const k of [12, 13, 14]) c.m[k] *= U; c.focus *= U; c.head = c.head.map(v => v * U); c.L.forEach(l => { l.p = l.p.map(v => v * U); l.t = l.t.map(v => v * U); }); }
  R.listExtensionsUsed().filter(e => /meshopt|quantization/.test(e.extensionName)).forEach(e => e.dispose());
  await io.write(path.join(WORK, 'baked.glb'), doc); fs.writeFileSync(path.join(WORK, 'cam.json'), JSON.stringify(meta));
  console.log(`[studio] baked.glb ${(fs.statSync(path.join(WORK, 'baked.glb')).size / 1e6).toFixed(1)} МБ, кадров ${n}`);
}
async function post() {
  const all = fs.readdirSync(path.join(WORK, 'raw')).filter(f => /^f\d+\.png$/.test(f)).map(f => +f.slice(1, 6)).sort((a, b) => a - b);
  const frames = list === '-' ? all : list.split(',').map(Number), W = Math.min(+workersArg, frames.length); fs.mkdirSync(path.join(WORK, 'frames'), { recursive: true });
  await Promise.all([...Array(W).keys()].map(async k => {
    const { b, p } = await open();
    await p.evaluate(() => {
      const g = window.__g(), { W, H, opts: O } = g.plan, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = W; c.height = H; window.__img = c;
      const bg = g.scene.background, glow = document.createElement('canvas'), gx = glow.getContext('2d'); glow.width = W >> 2; glow.height = H >> 2;
      window.__post = async i => {
        const im = new Image(); im.src = `/raw/f${String(i).padStart(5, '0')}.png`; await im.decode();
        x.globalCompositeOperation = 'source-over'; x.filter = 'none'; x.globalAlpha = 1;
        if (bg?.isTexture) { x.filter = 'brightness(.72) contrast(1.12)'; const s = bg.image, a = W / H, ia = s.width / s.height; let sx = 0, sy = 0, sw = s.width, sh = s.height; if (ia > a) { sw = sh * a; sx = (s.width - sw) / 2; } else { sh = sw / a; sy = (s.height - sh) / 2; } x.drawImage(s, sx, sy, sw, sh, 0, 0, W, H); x.filter = 'none'; }
        else { x.fillStyle = bg?.isColor ? '#' + bg.getHexString() : '#000'; x.fillRect(0, 0, W, H); }
        x.drawImage(im, 0, 0, W, H);
        if (O.bg !== 'green') { gx.filter = `brightness(.62) contrast(3) blur(${W / 170}px)`; gx.drawImage(c, 0, 0, glow.width, glow.height); x.globalCompositeOperation = 'screen'; x.globalAlpha = .14; x.drawImage(glow, 0, 0, W, H); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }
        return window.frame(i);
      };
    });
    for (const i of frames.filter((_, j) => j % W === k)) { const d = await p.evaluate(i => window.__post(i), i); fs.writeFileSync(path.join(WORK, 'frames', `f${String(i).padStart(5, '0')}.jpg`), Buffer.from(d.split(',')[1], 'base64')); }
    await b.close();
  }));
  console.log('[studio] субтитры и эффекты готовы');
}
