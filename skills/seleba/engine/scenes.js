// SELEBA scenes — style DIMENSION. One shared digital world (dust, point-cloud terrain slabs, wire cages, ghost tabs);
// every beat is a spot in that world, the camera flies from spot to spot. Foreground = tabs / panels at angles.
// Host = Seleba's clip inside a floating tab: never cut out, never scanned, nothing drawn over her picture.
import {THREE, SCENES, PLAN, W, H, CAM, C, col, fgFor, cl, lerp, eo, eio, quint, spring, hash, lat, esc,
  img, cover, rr, frameUrl, aspectOf, at, arr, items, rise, frame, FX} from './core.js';

const HOSTS = ['clip:host_lambo_b', 'clip:host_lambo_c', 'clip:host_lambo_d', 'clip:host_lambo_e', 'clip:host_toilet_a', 'clip:host_toilet_b', 'clip:host_crowd_kiss', 'clip:host_lambo_monkey'];
const BEATS = PLAN.beats, DEG = Math.PI / 180, SRGB = THREE.SRGBColorSpace;
const dur = b => b.e - b.s;
const MONO = (px, w = 500) => `${w} ${px}px "JetBrains Mono"`, TIGHT = (px, w = 600) => `${w} ${px}px "Inter Tight"`, HEAVY = px => `italic 900 ${px}px Inter`;
const TAGC = () => [C.accent, '#ff5a4e', '#1fbf4a', '#111111'];
const GLY = '01ABCDEF#$%&@*+=<>/\\|{}[]?!x0Z9';
const scram = (s, p, seed) => { s = lat(s); const n = Math.floor(s.length * cl(p)); let o = s.slice(0, n);
  for (let k = n; k < s.length; k++) o += s[k] === ' ' ? ' ' : GLY[Math.floor(hash(k * 7.7 + seed) * GLY.length)]; return o; };
const hexLine = (seed, n = 38) => { let o = ''; for (let k = 0; k < n; k++) o += k % 3 === 2 ? ' ' : '0123456789abcdef'[Math.floor(hash(seed * 13.1 + k * 3.7) * 16)]; return o; };
function T2(x, s, X, Y, font, c, align = 'left') { x.font = font; x.fillStyle = c; x.textAlign = align; x.textBaseline = 'alphabetic'; x.fillText(lat(s), X, Y); }

// ---------------- live canvas panel in 3D ----------------
function panel(w, h, pxw) {
  const c = document.createElement('canvas'); c.width = pxw; c.height = Math.round(pxw * h / w); const x = c.getContext('2d');
  const t = new THREE.CanvasTexture(c); t.colorSpace = SRGB; t.anisotropy = 8; t.minFilter = THREE.LinearMipmapLinearFilter;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map: t, transparent: true, toneMapped: false, side: THREE.DoubleSide, depthWrite: false}));
  m.userData = {c, x, t, W: c.width, H: c.height}; return m;
}
const flush = m => { m.userData.t.needsUpdate = true; };

// tab chrome. light = archive tab (grey bar, mono caps title, tags); dark = node card (code header, fields)
function tabLight(x, X, Y, w, h, o = {}) {
  const bar = o.bar || Math.round(h * .12);
  x.fillStyle = '#f3f3f3'; x.fillRect(X, Y, w, bar); x.fillStyle = '#cfcfcf'; x.fillRect(X + bar * .32, Y + bar * .2, 2, bar * .6);
  T2(x, String(o.t || '').toUpperCase(), X + bar * .55, Y + bar * .7, MONO(Math.round(bar * .5), 500), '#111');
  x.fillStyle = '#e8e8e8'; x.fillRect(X, Y + bar, w, h - bar);
  return [X, Y + bar, w, h - bar];
}
function tags(x, list, X, Y, fs) { let cx = X; const tc = TAGC();
  arr(list).forEach((t, k) => { x.font = MONO(fs, 500); const tw = x.measureText(lat(t).toUpperCase()).width + fs; const c = tc[k % 4];
    x.fillStyle = c; x.fillRect(cx, Y - fs * 1.15, tw, fs * 1.5); T2(x, String(t).toUpperCase(), cx + fs / 2, Y, MONO(fs, 500), fgFor(c)); cx += tw + fs * .35; }); }
function tabDark(x, X, Y, w, h, o = {}) {
  x.fillStyle = '#4a4b4e'; rr(x, X, Y, w, h, w * .02); x.fill(); x.strokeStyle = 'rgba(255,255,255,.08)'; x.lineWidth = 2; x.stroke();
  const fs = Math.round(w * .042); T2(x, String(o.code || '').toUpperCase(), X + fs * .8, Y + fs * 1.6, TIGHT(fs, 700), '#e6e6e6');
  x.fillStyle = '#e6e6e6'; x.beginPath(); x.arc(X + w - fs * 1.1, Y + fs * 1.15, fs * .32, 0, 7); x.fill();
  return fs;
}
// draw a media frame inside a rect (awaits the image → deterministic)
async function pic(x, ref, lt, X, Y, w, h, o = {}) { if (!ref) { x.fillStyle = '#2a2d36'; x.fillRect(X, Y, w, h); return null; } const im = await img(frameUrl(ref, lt, o.start || 0)); if (!im) return null;
  x.save(); if (o.blur) x.filter = `blur(${o.blur}px)`; cover(x, im, X, Y, w, h, .5, o.ay ?? .4); x.restore(); return im; }
// thermal camera palette (only for b-roll / dossiers, never on Seleba)
const THP = [[18, 20, 34], [40, 52, 86], [120, 140, 170], [205, 218, 232], [244, 246, 250], [255, 214, 90], [255, 150, 40], [235, 70, 20]];
function thermal(x, X, Y, w, h) { const d = x.getImageData(X, Y, w, h), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const l = (a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11) / 255; const f = Math.pow(l, 1.15) * (THP.length - 1.001); const k = Math.floor(f), r = f - k;
    const p = THP[k], q = THP[k + 1]; a[i] = p[0] + (q[0] - p[0]) * r; a[i + 1] = p[1] + (q[1] - p[1]) * r; a[i + 2] = p[2] + (q[2] - p[2]) * r; }
  x.putImageData(d, X, Y); }

// ---------------- the shared world ----------------
const anchor = i => { const a = i * .52; return new THREE.Vector3(Math.cos(a) * 58, Math.sin(i * 1.7) * 3, Math.sin(a) * 58); };
const facing = i => { const A = anchor(i), P = anchor(i - 1); return Math.atan2(P.x - A.x, P.z - A.z) + (hash(i * 4.1) - .5) * .9; };
const DIST = {host: 18.5, tabs: 22, nodes: 17, scan: 18, terrain: 24, iso: 64, decrypt: 19, orbit: 25, nosignal: 18, glitch: 16, end: 34};
const PITCH0 = {terrain: 24, iso: 32, end: 12};
const FOV = {iso: 20};
function pose(j, lt, off) {
  const b = BEATS[j]; const A = anchor(j), th = facing(j); const sc = b.scene || 'host';
  const yawR = b.yaw ?? (sc === 'host' ? 20 : 24), pitR = b.pitch ?? (sc === 'host' ? 5 : 10);
  const yo = (hash(j * 3.1) - .5) * 2 * yawR * DEG, po = ((PITCH0[sc] ?? 4) + hash(j * 5.7) * pitR) * DEG;
  const fov = FOV[sc] || 32; const d = (b.dist || DIST[sc] || 15) * (1 - (b.push ?? .07) * eio(lt / Math.max(1, dur(b))));
  const ang = th + yo + lt * .011 * (hash(j) > .5 ? 1 : -1);
  const tgt = A.clone(); if (off) tgt.add(off.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), th));
  const pos = tgt.clone().add(new THREE.Vector3(Math.sin(ang) * Math.cos(po), Math.sin(po), Math.cos(ang) * Math.cos(po)).multiplyScalar(d));
  return {pos, tgt, fov};
}
const FLY = .85;
function rig(b) { const j = b.i;
  return (lt, off) => { let {pos, tgt, fov} = pose(j, lt, off);
    if (j > 0 && lt < FLY && b.fly !== false) { const p = quint(lt / FLY), pr = pose(j - 1, dur(BEATS[j - 1])); const sw = Math.sin(Math.PI * p);
      pos = pr.pos.clone().lerp(pos, p).add(new THREE.Vector3(0, sw * 6, 0)); tgt = pr.tgt.clone().lerp(tgt, p); fov = lerp(pr.fov, fov, p) + sw * 14; }
    CAM.position.copy(pos); CAM.up.set(0, 1, 0); CAM.lookAt(tgt); CAM.updateMatrixWorld(); if (CAM.fov !== fov) { CAM.fov = fov; CAM.updateProjectionMatrix(); } };
}
let WORLD = null;
const WORDS = () => arr(PLAN.world_words || ['NO SIGNAL', 'ENCRYPTED', 'WALLET MAP', 'HOP 03', 'CASE 040', 'LEDGER', 'NODE 7A', 'ARCHIVE', 'SCAN', 'TRACE', 'UNKNOWN', 'MIRROR']);
async function ghostTex(k) {
  const c = document.createElement('canvas'); c.width = 420; c.height = 300; const x = c.getContext('2d');
  const refs = Object.keys(PLAN.media || {}).filter(r => !r.startsWith('clip:host_')); const ref = refs[Math.floor(hash(k * 9.3) * refs.length)];
  if (k % 3 === 2) { const fs = tabDark(x, 0, 0, 420, 300, {code: `SLB-${hexLine(k, 4).replace(/ /g, '').toUpperCase()}`}); await pic(x, ref, hash(k) * 4, 18, 46, 384, 150, {blur: 5});
    ['Node', 'Status', 'Area'].forEach((f, q) => T2(x, f + ': ' + hexLine(k + q, 9), 18, 228 + q * 22, TIGHT(15, 500), '#ddd')); }
  else { const r = tabLight(x, 0, 0, 420, 300, {t: WORDS()[k % WORDS().length], bar: 40}); await pic(x, ref, hash(k) * 4, r[0], r[1], r[2], r[3], {blur: 7});
    tags(x, [['Fiction', 'Node', 'Trace'][k % 3], 2019 + k % 8], 10, 290, 11); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = SRGB; return t;
}
async function world() {
  if (WORLD) return WORLD; const g = new THREE.Group();
  // dust
  { const N = 6000, p = new Float32Array(N * 3); for (let k = 0; k < N; k++) { const r = 10 + hash(k * 1.31) * 110, a = hash(k * 2.77) * 6.283; p[k * 3] = Math.cos(a) * r; p[k * 3 + 1] = (hash(k * 3.9) - .5) * 60; p[k * 3 + 2] = Math.sin(a) * r; }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.add(new THREE.Points(gg, new THREE.PointsMaterial({color: 0xd4dbff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: .5, depthWrite: false, toneMapped: false}))); }
  // point-cloud terrain slabs (LiDAR look), three layers
  const ac = new THREE.Color(C.accent);
  [[-13, 1], [-19, 0], [-25, 2]].forEach(([y0, kind], s) => { const G = 170, S = 250, N = G * G, p = new Float32Array(N * 3), cc = new Float32Array(N * 3);
    for (let iz = 0, n = 0; iz < G; iz++) for (let ix = 0; ix < G; ix++, n++) { const x = (ix / G - .5) * S, z = (iz / G - .5) * S;
      const hh = Math.sin(x * .045 + s) * Math.cos(z * .038) * 2.4 + Math.sin(x * .13 + z * .09) * .9 + (hash(n * .37 + s) - .5) * .9;
      const crater = Math.sin(x * .021 + s * 2) * Math.sin(z * .027 - s) > .55; p[n * 3] = x + (hash(n) - .5) * .9; p[n * 3 + 1] = y0 + hh - (crater ? 1.5 : 0); p[n * 3 + 2] = z + (hash(n * 1.7) - .5) * .9;
      let l = crater ? .1 : .35 + .45 * hash(n * 2.3 + s) + hh * .06; const tint = kind === 1 ? .45 : 0;
      cc[n * 3] = lerp(l, ac.r * l * 1.6, tint); cc[n * 3 + 1] = lerp(l, ac.g * l * 1.6, tint); cc[n * 3 + 2] = lerp(l, ac.b * l * 1.6, tint); }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(p, 3)); gg.setAttribute('color', new THREE.BufferAttribute(cc, 3));
    g.add(new THREE.Points(gg, new THREE.PointsMaterial({size: 1.7, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: .85, depthWrite: false, toneMapped: false}))); });
  // wire cages + vertical data lines
  const lm = new THREE.LineBasicMaterial({color: 0xaab2c8, transparent: true, opacity: .32, toneMapped: false});
  for (let k = 0; k < 10; k++) { const A = anchor(k * 4 + 2); const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(26 + hash(k) * 16, 18 + hash(k * 2) * 10, 26 + hash(k * 3) * 16)), lm);
    e.position.copy(A).multiplyScalar(1.12 + hash(k * 5) * .2); e.position.y = -2; e.rotation.y = hash(k * 7) * 3; g.add(e); }
  { const p = []; const tc = TAGC(); for (let k = 0; k < 90; k++) { const a = hash(k * 4.4) * 6.283, r = 75 + hash(k * 6.1) * 40, x = Math.cos(a) * r, z = Math.sin(a) * r, y0 = -14, y1 = y0 + 6 + hash(k * 8.8) * 34; p.push(x, y0, z, x, y1, z); }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.add(new THREE.LineSegments(gg, new THREE.LineBasicMaterial({color: C.accent, transparent: true, opacity: .55, toneMapped: false}))); }
  // ghost tabs: the web around
  const tex = []; for (let k = 0; k < 12; k++) tex.push(await ghostTex(k));
  for (let k = 0; k < 80; k++) { const band = hash(k * 2.2) > .45; const r = band ? 76 + hash(k * 3.3) * 30 : 18 + hash(k * 3.3) * 20, a = hash(k * 5.5) * 6.283;
    const s = 3 + hash(k * 7.7) * 5; const m = new THREE.Mesh(new THREE.PlaneGeometry(s * 1.4, s), new THREE.MeshBasicMaterial({map: tex[k % tex.length], transparent: true, opacity: .32 + hash(k * 9.9) * .45, side: THREE.DoubleSide, toneMapped: false, depthWrite: false}));
    m.position.set(Math.cos(a) * r, -6 + hash(k * 4.4) * 22, Math.sin(a) * r); m.lookAt(0, m.position.y + (hash(k) - .5) * 20, 0); m.rotateY((hash(k * 6.6) - .5) * 1.6); m.rotateZ((hash(k * 8.1) - .5) * .5); g.add(m); }
  g.traverse(o => { o.userData.keep = true; }); WORLD = g; return g;
}
// every scene: dark void + world + its foreground group placed at its spot
async function stage(s, b, setPost) {
  s.background = new THREE.Color(C.paper); s.fog = new THREE.Fog(C.paper, 40, 150); s.add(await world());
  const G = new THREE.Group(); G.position.copy(anchor(b.i)); G.rotation.y = facing(b.i); s.add(G); if (setPost) setPost({name: 'dim'}); return G;
}
// heavy italic headline on tag blocks (HTML)
function headline(b, T, o = {}) {
  const lines = arr(b.title); if (!lines.length) return ''; const size = o.size || b.size || 112; const bg = o.bg || C.accent2, fg = o.fg || fgFor(bg);
  const pos = o.center ? 'left:50%;top:50%;transform:translate(-50%,-50%);text-align:center' : `left:34px;bottom:${o.bottom ?? 84}px`;
  return `<div style="position:absolute;${pos};font:italic 900 ${size}px Inter;line-height:1;text-transform:uppercase;letter-spacing:-.02em">
    ${lines.map((l, k) => { const t0 = at(b, arr(b.titleAt)[k], k, Math.max(2, lines.length)); const p = eo((T - t0) / .35);
      return `<div style="margin-bottom:8px"><span style="display:inline-block;background:${bg};color:${fg};padding:.04em .16em .08em;clip-path:inset(0 ${(1 - p) * 100}% 0 0)">${rise(l, T, t0 + .05, {stagger: .02, dur: .35})}</span></div>`; }).join('')}</div>`;
}
const project = (v, G) => { const p = v.clone(); if (G) p.applyMatrix4(G.matrixWorld); p.project(CAM); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H, p.z]; };
const appear = (T, t0, d = .45) => cl((T - t0) / d);

// =============== HOST — Seleba inside a floating tab, satellites of encrypted data around ===============
SCENES.host = async (s, b, setPost) => {
  const G = await stage(s, b, setPost); const ref = b.media || HOSTS[0]; const asp = aspectOf(ref);
  const tw = 12.4, ih = tw / asp, bar = .52, foot = .46; const P = panel(tw, ih + bar + foot, 1680); G.add(P);
  const sats = arr(b.side ?? [{kind: 'hex'}, {kind: 'tags'}]).slice(0, 3).map((sd, k) => { const p = panel(3.6, 2.5, 560); const side = k % 2 ? -1 : 1;
    p.position.set(side * (8.2 + k * .4), (k === 2 ? -2.2 : 1.6) - k * .6, -2.6 - k); p.rotation.y = -side * 28 * DEG; G.add(p); return [p, sd]; });
  const cam = rig(b); const ttl = b.file || `seleba_cam_${String(b.i + 1).padStart(2, '0')}.mov`;
  return async (T, lt) => {
    cam(lt); const u = P.userData, x = u.x, k = u.W / tw; x.clearRect(0, 0, u.W, u.H);
    const r = tabLight(x, 0, 0, u.W, u.H, {t: ttl, bar: bar * k});
    await pic(x, ref, lt + (b.start || 0), 0, bar * k, u.W, ih * k);
    x.fillStyle = '#e8e8e8'; x.fillRect(0, (bar + ih) * k, u.W, foot * k); tags(x, b.tags || ['Live', 'Seleba', 'EP ' + String(PLAN.ep || 5).padStart(3, '0')], 14, u.H - foot * k * .28, Math.round(foot * k * .36));
    T2(x, `${String(Math.floor((T) / 60)).padStart(2, '0')}:${String(Math.floor(T % 60)).padStart(2, '0')}:${String(Math.floor(T * 24 % 24)).padStart(2, '0')}`, u.W - 16, u.H - foot * k * .3, MONO(Math.round(foot * k * .36)), '#111', 'right'); flush(P);
    for (const [p, sd] of sats) { const v = p.userData, y = v.x; y.clearRect(0, 0, v.W, v.H); const op = appear(T, b.s + .3);
      if (sd.kind === 'tags' || sd.t) { const rr2 = tabLight(y, 0, 0, v.W, v.H, {t: sd.t || 'node_' + hexLine(b.i, 5).replace(/ /g, ''), bar: 44}); if (sd.media) await pic(y, sd.media, lt, ...rr2, {blur: sd.blur ?? 0});
        else { y.fillStyle = '#101114'; y.fillRect(...rr2); for (let q = 0; q < 9; q++) T2(y, scram(sd.lines?.[q] || hexLine(b.i * 9 + q, 30), cl((lt - q * .2) / .8), q + b.i), 16, 80 + q * 26, MONO(17), q % 4 ? '#9aa3b5' : C.accent2); } }
      else { y.fillStyle = 'rgba(8,9,12,.82)'; y.fillRect(0, 0, v.W, v.H); y.strokeStyle = 'rgba(255,255,255,.3)'; y.lineWidth = 2; y.strokeRect(1, 1, v.W - 2, v.H - 2);
        for (let q = 0; q < 13; q++) T2(y, hexLine(b.i * 31 + q + Math.floor(lt * 6) * (q % 3 === 0), 33), 16, 34 + q * 29, MONO(18), q === 4 ? C.accent : '#cfd5e6'); }
      p.material.opacity = op; flush(p); }
    return headline(b, T) + frame(b);
  };
};

// =============== TABS — archive of tabs cascading in space (lists of places / people / clips) ===============
SCENES.tabs = async (s, b, setPost) => {
  const G = await stage(s, b, setPost); const list = items(b.items); const n = list.length;
  const tw = b.tw || 5.4, th = tw * .72;
  const P = list.map((it, k) => { const p = panel(tw, th, 760); const col3 = k % 3, row = Math.floor(k / 3);
    p.position.set((k - (n - 1) / 2) * tw * .62, (col3 - 1) * -th * .42 + (row % 2) * .3, -k * .55 + (hash(k + b.i) - .5) * 1.4); p.rotation.y = (hash(k * 3 + b.i) - .5) * 26 * DEG; p.rotation.x = (hash(k * 5) - .5) * 8 * DEG; G.add(p); p.userData.it = it; return p; });
  const cam = rig(b); const ts = list.map((it, k) => at(b, it.at, k, n)); let curOff = new THREE.Vector3();
  return async (T, lt) => {
    let act = -1; ts.forEach((t, k) => { if (T >= t) act = k; });
    const tgt = act >= 0 ? P[act].position.clone().multiplyScalar(.55) : new THREE.Vector3(); curOff.lerp(tgt, .12); if (lt < .05) curOff.copy(tgt);
    cam(lt, act >= 0 ? new THREE.Vector3(lerp(0, P[act].position.x * .5, eo((T - ts[act]) / .6)), 0, 0) : null);
    for (let k = 0; k < n; k++) { const p = P[k], u = p.userData, x = u.x, it = u.it; const a = appear(T, ts[k]); x.clearRect(0, 0, u.W, u.H);
      const r = tabLight(x, 0, 0, u.W, u.H, {t: it.t, bar: 64}); await pic(x, it.media, lt + k * .7, ...r, {blur: k === act ? 0 : 3, start: it.start || 0});
      if (it.cat || it.tags) tags(x, arr(it.tags || [it.cat]).concat(it.year ? [it.year] : []), 12, u.H - 16, 17);
      if (k === act) { x.strokeStyle = C.accent2; x.lineWidth = 6; x.strokeRect(3, 3, u.W - 6, u.H - 6); }
      p.material.opacity = a; p.scale.setScalar(.88 + .12 * spring(a * 1.2)); flush(p); }
    return headline(b, T, {size: 96}) + frame(b);
  };
};

// =============== NODES — linked cards: trail, scheme, who-pays-whom ===============
SCENES.nodes = async (s, b, setPost) => {
  const G = await stage(s, b, setPost); const list = items(b.items); const n = list.length; const cw = 4.3, ch = 4.4;
  const P = list.map((it, k) => { const p = panel(cw, ch, 620); p.position.set((k - (n - 1) / 2) * 5.6, (k % 2 ? -1.9 : 1.7) + (hash(k + 3) - .5) * .6, (hash(k * 7 + b.i) - .5) * 3); p.rotation.y = (hash(k * 2) - .5) * 14 * DEG; G.add(p); p.userData.it = it; return p; });
  const links = []; for (let k = 0; k < n - 1; k++) { const a = P[k].position.clone().add(new THREE.Vector3(cw / 2, -.6, 0)), d = P[k + 1].position.clone().add(new THREE.Vector3(-cw / 2, -.6, 0));
    const cv = new THREE.CubicBezierCurve3(a, a.clone().add(new THREE.Vector3(1.6, 0, 0)), d.clone().add(new THREE.Vector3(-1.6, 0, 0)), d); const pts = cv.getPoints(60);
    const g = new THREE.BufferGeometry().setFromPoints(pts); const l = new THREE.Line(g, new THREE.LineBasicMaterial({color: 0xffffff, toneMapped: false, transparent: true, opacity: .9})); g.setDrawRange(0, 0); G.add(l); links.push(l);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(.07, 12, 8), new THREE.MeshBasicMaterial({color: 0xffffff})); dot.position.copy(a); G.add(dot); }
  const cam = rig(b); const ts = list.map((it, k) => at(b, it.at, k, n));
  return async (T, lt) => {
    let act = 0; ts.forEach((t, k) => { if (T >= t) act = k; }); const pa = eo((T - ts[act]) / .8); const prev = P[Math.max(0, act - 1)].position, cur = P[act].position;
    cam(lt, new THREE.Vector3(lerp(prev.x, cur.x, pa) * .85, 0, 0));
    for (let k = 0; k < n; k++) { const p = P[k], u = p.userData, x = u.x, it = u.it; x.clearRect(0, 0, u.W, u.H); const fs = tabDark(x, 0, 0, u.W, u.H, {code: it.code || `SLB-${hexLine(k + b.i * 7, 5).replace(/ /g, '').toUpperCase()}`});
      const mh = u.H * .44; if (it.media) await pic(x, it.media, lt + k, fs * .8, fs * 2.4, u.W - fs * 1.6, mh); else { x.fillStyle = '#111215'; x.fillRect(fs * .8, fs * 2.4, u.W - fs * 1.6, mh);
        T2(x, it.big || it.t, u.W / 2, fs * 2.4 + mh * .62, HEAVY(Math.round(mh * .36)), k === act ? C.accent2 : '#e8ebf1', 'center'); }
      const fields = it.fields || [['Node', it.t], ['Role', it.sub || '—']]; fields.slice(0, 4).forEach(([kk, vv], q) => { const y = fs * 2.4 + mh + fs * 1.5 + q * fs * 1.35;
        T2(x, kk + ': ', fs * .8, y, TIGHT(fs * .9, 500), '#d6d6d6'); x.font = TIGHT(fs * .9, 500); const w0 = x.measureText(lat(kk + ': ')).width; T2(x, scram(String(vv), appear(T, ts[k] + .1 + q * .12, .5), k * 10 + q), fs * .8 + w0, y, TIGHT(fs * .9, 800), '#fff'); });
      T2(x, 'See more', fs * .8, u.H - fs * .9, TIGHT(fs * .8, 500), '#d6d6d6');
      const a = appear(T, ts[k]); p.material.opacity = a; p.scale.setScalar(.9 + .1 * spring(a * 1.3)); flush(p); }
    links.forEach((l, k) => { l.geometry.setDrawRange(0, Math.round(61 * cl((T - ts[k] - .25) / Math.max(.3, ts[k + 1] - ts[k] - .25)))); });
    return headline(b, T, {size: 92}) + frame(b);
  };
};

// =============== SCAN — identification: boxes, crops floating in depth, thermal (people / dossiers, never Seleba) ===============
const FACE = [['left part of face', [.18, .12, .38, .8]], ['eye.1', [.33, .3, .14, .12]], ['eye.2', [.53, .3, .14, .12]], ['nose', [.44, .42, .12, .16]], ['mouth.1', [.39, .6, .22, .12]]];
SCENES.scan = async (s, b, setPost) => {
  const G = await stage(s, b, setPost); const ref = b.media; const pw = 15, ph = 8.44; const P = panel(pw, ph, 1700); G.add(P);
  const boxes = (b.boxes || FACE).map(([t, r]) => ({t, r})); const crops = boxes.slice(1).map((bx, k) => { const p = panel(2.2, 1.5, 320); G.add(p); return p; });
  const words = arr(b.marks || ['(unknown)', '(courier)', '(client)', '(no kyc)', '(cash)', '(wallet)']); const stream = arr(b.stream || ['not who you know', 'who you do know', 'yet']);
  const cam = rig(b); const L = .3; let base = null;
  return async (T, lt) => {
    cam(lt); const u = P.userData, x = u.x; x.clearRect(0, 0, u.W, u.H); const lw = Math.round(u.W * L);
    x.fillStyle = C.accent2; x.fillRect(0, 0, lw, u.H); x.fillStyle = '#0c0d10'; x.fillRect(lw, 0, u.W - lw, u.H);
    const lines = arr(b.title || ['Who', 'is', 'this?']); x.font = HEAVY(100); const lw0 = Math.max(...lines.map(l => x.measureText(lat(l).toUpperCase()).width)); const fs = Math.min(150, u.H / (lines.length + .6), 100 * (lw - 60) / lw0);
    lines.forEach((l, k) => { const p = appear(T, at(b, arr(b.titleAt)[k], k, lines.length) - .2, .4); x.save(); x.beginPath(); x.rect(0, 0, lw * p + 4, u.H); x.clip(); T2(x, String(l).toUpperCase(), 26, fs * (k + 1.05), HEAVY(fs), '#111'); x.restore(); });
    const MX = lw + 40, MY = 40, MW = u.W - lw - 80, MH = u.H - 80;
    await pic(x, ref, lt + (b.start || 0), MX, MY, MW, MH, {ay: .35}); if (b.thermal) thermal(x, MX, MY, MW, MH);
    if (b.thermal) { T2(x, 'zone-alarm', MX + 14, MY + 30, TIGHT(24, 500), '#fff'); T2(x, `Avg:${(23 + hash(Math.floor(lt * 4)) * 2).toFixed(1)} Min:15.8 Max:${(35 + hash(b.i) * 3).toFixed(1)} C`, MX + 14, MY + 58, TIGHT(24, 500), '#fff');
      x.strokeStyle = '#5bd65b'; x.lineWidth = 3; x.strokeRect(MX + 8, MY + 8, MW - 16, MH - 16); }
    // encrypted stream
    x.globalAlpha = .85; for (let q = 0; q < 14; q++) { const line = stream[q % stream.length]; T2(x, scram(line, appear(T, b.t0 + q * .15, .6), q), MX + MW * .55 + (hash(q) - .5) * 60, MY + MH * .25 + q * 24, MONO(19, q % 3 ? 400 : 700), '#fff'); } x.globalAlpha = 1;
    words.forEach((w, q) => { const a = appear(T, b.t0 + .4 + q * .35, .3); if (!a) return; T2(x, w, MX + MW * (.08 + hash(q * 3.3 + b.i) * .4), MY + MH * (.15 + hash(q * 7.1) * .75), MONO(20, 400), `rgba(255,255,255,${a})`); });
    const bt = boxes.map((bx, k) => at(b, bx.at, k, boxes.length));
    boxes.forEach((bx, k) => { const a = appear(T, bt[k], .25); if (!a) return; const [rx, ry, rw, rh] = bx.r; const X = MX + rx * MW, Y = MY + ry * MH, w = rw * MW * (.7 + .3 * a), h = rh * MH * (.7 + .3 * a);
      x.strokeStyle = C.accent2; x.lineWidth = 4; x.strokeRect(X, Y, w, h); x.font = MONO(18, 700); const tw = x.measureText(bx.t).width + 16; x.fillStyle = C.accent2; x.fillRect(X - 2, Y - 28, tw, 28); T2(x, bx.t, X + 6, Y - 8, MONO(18, 700), '#000'); });
    flush(P);
    // crops pop out of the panel toward the camera
    for (let k = 0; k < crops.length; k++) { const bx = boxes[k + 1], p = crops[k], v = p.userData, y = v.x; const a = appear(T, bt[k + 1] + .2, .5);
      const [rx, ry, rw, rh] = bx.r; y.clearRect(0, 0, v.W, v.H); y.drawImage(u.c, MX + rx * MW, MY + ry * MH, rw * MW, rh * MH, 0, 0, v.W, v.H); y.strokeStyle = C.accent2; y.lineWidth = 8; y.strokeRect(0, 0, v.W, v.H);
      const lx = (lw + 40 + (rx + rw / 2) * MW) / u.W * pw - pw / 2, ly = ph / 2 - (40 + (ry + rh / 2) * MH) / u.H * ph;
      p.position.set(lerp(lx, lx + (k % 2 ? 2.6 : -2.2) + (k - 1.5) * .8, eo(a)), lerp(ly, ly + (k < 2 ? 1.6 : -1.4), eo(a)), lerp(.05, 1.4 + k * .5, eo(a))); p.rotation.y = (k % 2 ? -1 : 1) * 12 * DEG * a; p.material.opacity = a; flush(p); }
    return frame(b);
  };
};

// =============== TERRAIN — exploded point-cloud layers (going deeper: hops, levels, volume) ===============
SCENES.terrain = async (s, b, setPost) => {
  const G = await stage(s, b, setPost); const layers = items(b.items).length ? items(b.items) : [{t: 'Layer 01'}, {t: 'Layer 02'}, {t: 'Layer 03'}];
  const nL = layers.length, GX = 120, GZ = 80, SX = 14, SZ = 9.5, gap = 2.8; const ac = new THREE.Color(C.accent), a2 = new THREE.Color(C.accent2);
  const L = layers.map((it, s2) => { const N = GX * GZ, tgt = new Float32Array(N * 3), src = new Float32Array(N * 3), cc = new Float32Array(N * 3);
    for (let iz = 0, q = 0; iz < GZ; iz++) for (let ix = 0; ix < GX; ix++, q++) { const x = (ix / GX - .5) * SX, z = (iz / GZ - .5) * SZ; const edge = Math.abs(x) > SX / 2 - .8 * hash(iz * 3 + s2) || Math.abs(z) > SZ / 2 - .6 * hash(ix * 5 + s2);
      const hole = Math.hypot(x + 1.5 - s2, z + .5) < 1.6 + s2 * .2 || Math.hypot(x - 3, z - 1.5) < .9;
      const h = Math.sin(x * .9 + s2) * Math.cos(z * .7) * .25 + (hash(q * .7 + s2) - .5) * (s2 === 1 ? .55 : .2) - (hole ? .35 : 0);
      tgt[q * 3] = x; tgt[q * 3 + 1] = h; tgt[q * 3 + 2] = z; src[q * 3] = x * 2.2 + (hash(q) - .5) * 16; src[q * 3 + 1] = (hash(q * 1.3) - .5) * 14; src[q * 3 + 2] = z * 2 + (hash(q * 2.1) - .5) * 12;
      let l = edge ? 0 : hole ? .12 : .5 + .45 * hash(q * 3.7 + s2); const c = s2 === 1 ? ac : s2 === 2 ? a2 : null;
      cc[q * 3] = c ? lerp(l, c.r * l, .55) : l; cc[q * 3 + 1] = c ? lerp(l, c.g * l, .55) : l; cc[q * 3 + 2] = c ? lerp(l, c.b * l, .55) : l; }
    const g = new THREE.BufferGeometry(); const pos = new Float32Array(src); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(cc, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({size: 2, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false}));
    pts.position.y = ((nL - 1) / 2 - s2) * gap; G.add(pts); return {pts, tgt, src, pos, it}; });
  const cage = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(SX + 2, nL * gap + 1.5, SZ + 2)), new THREE.LineBasicMaterial({color: 0xffffff, transparent: true, opacity: .4, toneMapped: false})); G.add(cage);
  const cam = rig(b); const ts = layers.map((it, k) => at(b, it.at, k, nL)); G.rotation.y += (hash(b.i) - .5) * .6;
  return async (T, lt) => {
    cam(lt); G.updateMatrixWorld(true); let html = '';
    L.forEach((l, k) => { const p = eio((T - ts[k]) / 1.1); const a = l.pos; for (let q = 0; q < a.length; q++) a[q] = l.src[q] + (l.tgt[q] - l.src[q]) * p; l.pts.geometry.attributes.position.needsUpdate = true; l.pts.material.opacity = cl(p * 2);
      l.pts.rotation.y = lt * .03 * (k % 2 ? 1 : -1);
      if (p > .6) { const [sx, sy] = project(new THREE.Vector3(SX / 2 + .4, l.pts.position.y, 0), G); const o = cl((p - .6) / .3);
        html += `<div style="position:absolute;left:${Math.min(W - 420, sx + 20)}px;top:${sy - 22}px;opacity:${o};font:500 18px 'JetBrains Mono';letter-spacing:.1em;text-transform:uppercase;color:#fff">
          <span style="background:${[C.ink, C.accent, C.accent2][k % 3]};color:${fgFor([C.ink, C.accent, C.accent2][k % 3])};padding:5px 10px">${esc(l.it.t)}</span>${l.it.sub ? `<div style="margin-top:8px;opacity:.8">${esc(l.it.sub)}</div>` : ''}</div>`; } });
    if (b.value !== undefined) { const p = eo((T - at(b, b.valueAt, 0, 1)) / 1.6); const v = Math.round(lerp(b.from || 0, b.value, p));
      html += `<div style="position:absolute;left:34px;bottom:90px;color:${C.ink}"><div style="font:500 18px 'JetBrains Mono';letter-spacing:.14em;text-transform:uppercase;opacity:.8">${esc(b.label || '')}</div>
        <div style="font:italic 900 150px Inter;line-height:1;letter-spacing:-.03em">${esc((b.prefix || '') + v.toLocaleString('en-US') + (b.suffix || ''))}</div></div>`; }
    return html + headline(b, T, {size: 96}) + frame(b);
  };
};

// =============== ISO — isometric data field: money, volume, %, scores ===============
SCENES.iso = async (s, b, setPost) => {
  const G = await stage(s, b, setPost); const tc = TAGC();
  { const pts = [], N = 34; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const r = Math.hypot(i - N / 2, j - N / 2) / (N / 2); if (hash(i * 31 + j * 7 + b.i) < .35 + r * .5) continue; pts.push([i - N / 2, j - N / 2]); }
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(.62, .62).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0xffffff, toneMapped: false}), pts.length); const o = new THREE.Object3D();
    pts.forEach(([i, j], k) => { o.position.set(i * .7, 2.2, j * .7); o.updateMatrix(); m.setMatrixAt(k, o.matrix); }); G.add(m); G.userData.cells = m; }
  const mesh = new THREE.PlaneGeometry(22, 22, 30, 30).rotateX(-Math.PI / 2); const mp = mesh.attributes.position;
  for (let q = 0; q < mp.count; q++) { const x = mp.getX(q), z = mp.getZ(q); mp.setY(q, -1.2 + Math.max(0, Math.sin(x * .7) * Math.cos(z * .6)) * 1.6 + (hash(q * 2.7 + b.i) > .93 ? 2.5 + hash(q) * 3 : 0)); }
  const wire = new THREE.LineSegments(new THREE.WireframeGeometry(mesh), new THREE.LineBasicMaterial({color: 0xffffff, transparent: true, opacity: .55, toneMapped: false})); G.add(wire);
  const bars = []; for (let k = 0; k < 22; k++) { const side = k < 11 ? -1 : 1; const x = side * (13 + hash(k * 2) * 5), z = (hash(k * 3.3 + b.i) - .5) * 14, h = 4 + hash(k * 4.1) * 14;
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, -2, z), new THREE.Vector3(x, -2 + h, z)]); const l = new THREE.Line(g, new THREE.LineBasicMaterial({color: tc[k % 3], toneMapped: false})); G.add(l); bars.push([l, h]);
    const cap = new THREE.Mesh(new THREE.PlaneGeometry(.5, .3), new THREE.MeshBasicMaterial({color: k % 2 ? 0xffe9a0 : C.accent2, toneMapped: false, side: 2})); cap.position.set(x, -2 + h, z); cap.rotation.x = -Math.PI / 2; G.add(cap); bars[k].push(cap); }
  const balls = []; for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.55, 24, 16), new THREE.MeshBasicMaterial({color: k % 2 ? C.hot : '#ffd23a', toneMapped: false})); m.position.set(14 + hash(k) * 4, 2 + hash(k * 3) * 6, -6 + k * 2.6); G.add(m); balls.push(m); }
  const tower = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.4, 9, 2.4, 3, 9, 3)), new THREE.LineBasicMaterial({color: C.accent, toneMapped: false})); tower.position.set(-14, 2.5, 8); G.add(tower);
  const cam = rig(b);
  return async (T, lt) => {
    cam(lt, new THREE.Vector3(0, 1, 0)); const p = eo((T - b.s - .2) / 1.4);
    bars.forEach(([l, h, cap], k) => { const q = eo((T - b.s - .3 - k * .05) / .9); l.scale.y = 1; l.geometry.attributes.position.setY(1, -2 + h * q); l.geometry.attributes.position.needsUpdate = true; cap.position.y = -2 + h * q; });
    balls.forEach((m, k) => { m.position.y = 2 + hash(k * 3) * 6 + Math.sin(lt * 1.5 + k) * .4; });
    G.userData.cells.position.y = lerp(4, 0, p); G.userData.cells.material.opacity = p; G.userData.cells.material.transparent = true;
    const v = Math.round(lerp(b.from || 0, b.value || 0, eo((T - at(b, b.valueAt, 0, 1)) / 1.6)));
    const kp = arr(b.kpis).map(([k, val, d], q) => `<div style="display:flex;gap:18px;opacity:${appear(T, b.t0 + .6 + q * .35)};margin-top:6px"><span style="width:160px;opacity:.7">${esc(k)}</span><span style="font-weight:700">${esc(scram(String(val), appear(T, b.t0 + .7 + q * .35, .6), q))}</span>${d ? `<span style="color:${String(d).startsWith('-') ? '#ff5a4e' : C.accent2}">${esc(d)}</span>` : ''}</div>`).join('');
    return `<div style="position:absolute;left:34px;bottom:92px;color:${C.ink}">
      <div style="font:500 18px 'JetBrains Mono';letter-spacing:.14em;text-transform:uppercase;opacity:.85">${esc(b.label || '')}</div>
      ${b.value !== undefined ? `<div style="font:italic 900 168px Inter;line-height:1;letter-spacing:-.03em;margin:6px 0 10px">${esc((b.prefix || '') + v.toLocaleString('en-US') + (b.suffix || ''))}</div>` : ''}
      ${b.delta ? `<span style="background:${C.accent2};color:#000;padding:6px 12px;font:600 20px 'Inter Tight'">${esc(b.delta)}</span>` : ''}
      <div style="margin-top:14px;font:500 18px 'JetBrains Mono';letter-spacing:.06em">${kp}</div></div>` + headline(b, T, {size: 92, bottom: 560}) + frame(b);
  };
};

// =============== DECRYPT — text windows decoding in space: chats, terminal, offers, passwords ===============
SCENES.decrypt = async (s, b, setPost) => {
  const G = await stage(s, b, setPost); const ws = items(b.items); const n = ws.length;
  const P = ws.map((w, k) => { const big = n === 1; const pw = w.w || (big ? 9.5 : 7.2), ph = w.h || (big ? 6 : 4.8); const p = panel(pw, ph, Math.round(pw * 120));
    p.position.set(n === 1 ? 0 : (k - (n - 1) / 2) * 6.4, (k % 2 ? -.9 : .7), -k * 1.3); p.rotation.y = n === 1 ? 0 : (k - (n - 1) / 2) * -16 * DEG; G.add(p); p.userData.w = w; return p; });
  const cam = rig(b); const ts = ws.map((w, k) => at(b, w.at, k, n));
  return async (T, lt) => {
    cam(lt, P.length > 1 ? new THREE.Vector3(0, 0, -.6) : null);
    for (let k = 0; k < n; k++) { const p = P[k], u = p.userData, x = u.x, w = u.w; x.clearRect(0, 0, u.W, u.H); const t0 = ts[k]; const fs = Math.round(u.W / 30);
      const r = tabLight(x, 0, 0, u.W, u.H, {t: w.t || 'untitled', bar: fs * 2.1}); const [X, Y, WW, HH] = r;
      if (w.type === 'term') { x.fillStyle = '#07080a'; x.fillRect(X, Y, WW, HH); arr(w.lines).forEach((l, q) => { const tq = t0 + q * .55; if (T < tq) return; T2(x, scram(l, appear(T, tq, .5), q + k), X + fs, Y + fs * 1.8 + q * fs * 1.5, MONO(fs, 500), q === arr(w.lines).length - 1 ? C.accent2 : '#d8dde8'); });
        if (Math.floor(T * 2) % 2) { x.fillStyle = C.accent2; x.fillRect(X + fs, Y + fs * 1.8 + arr(w.lines).length * fs * 1.5 - fs, fs * .6, fs * 1.1); } }
      else if (w.type === 'chat') { x.fillStyle = '#f7f7f7'; x.fillRect(X, Y, WW, HH); let y = Y + fs * 1.2;
        arr(w.msgs).forEach((m, q) => { const tq = at(b, m.at, q, arr(w.msgs).length + 1) + (q ? .4 : 0); if (T < tq) return; const me = m.from === 'me'; x.font = TIGHT(fs, 500);
          const txt = scram(m.t, appear(T, tq + .1, .6), q * 3); const lines = wrap(x, txt, WW * .62); const bw = Math.max(...lines.map(l => x.measureText(l).width)) + fs * 1.4, bh = lines.length * fs * 1.35 + fs * .8;
          const bx = me ? X + WW - bw - fs : X + fs; x.fillStyle = me ? C.accent : '#e2e2e6'; rr(x, bx, y, bw, bh, fs * .7); x.fill(); lines.forEach((l, li) => T2(x, l, bx + fs * .7, y + fs * 1.25 + li * fs * 1.35, TIGHT(fs, 500), me ? fgFor(C.accent) : '#111'));
          y += bh + fs * .7; }); }
      else { x.fillStyle = '#f7f7f7'; x.fillRect(X, Y, WW, HH); if (w.title) T2(x, w.title, X + fs, Y + fs * 2.6, HEAVY(Math.round(fs * 2)), '#111');
        arr(w.lines).forEach((l, q) => { const tq = t0 + .3 + q * .5; const yy = Y + fs * (w.title ? 5 : 2) + q * fs * 1.7; T2(x, scram(l, appear(T, tq, .7), q * 5 + k), X + fs, yy, MONO(fs, 500), '#111');
          if (T > tq + .8 && w.redact && w.redact.includes(q)) { x.fillStyle = '#111'; x.fillRect(X + fs * .8, yy - fs, WW * .5, fs * 1.3); } }); }
      if (w.stamp && T > t0 + 1) { x.save(); x.translate(X + WW * .72, Y + HH * .75); x.rotate(-.18); x.strokeStyle = C.accent2 === '#a6f5a0' ? '#ff5a4e' : C.accent2; x.lineWidth = 6; x.font = HEAVY(fs * 1.8); const sw = x.measureText(lat(w.stamp)).width + fs;
        x.strokeRect(-sw / 2, -fs * 1.5, sw, fs * 2.2); T2(x, w.stamp, 0, fs * .2, HEAVY(fs * 1.8), x.strokeStyle, 'center'); x.restore(); }
      const a = appear(T, t0 - .25); p.material.opacity = a; p.scale.setScalar(.92 + .08 * spring(a * 1.3)); flush(p); }
    return headline(b, T, {size: 92}) + frame(b);
  };
};
function wrap(x, s, mw) { const ws = String(s).split(' '); const out = []; let cur = ''; for (const w of ws) { const t = cur ? cur + ' ' + w : w; if (x.measureText(t).width > mw && cur) { out.push(cur); cur = w; } else cur = t; } if (cur) out.push(cur); return out; }

// =============== ORBIT — blurred portrait, files floating in depth around it (leaks, archives, someone's world) ===============
SCENES.orbit = async (s, b, setPost) => {
  const G = await stage(s, b, setPost); const list = items(b.items); const n = list.length;
  const bg = panel(24, 13.5, 1400); bg.position.z = -5; G.add(bg);
  const P = list.map((it, k) => { const p = panel(3, 3.57, 300); const a = (k / n) * Math.PI * 2 + hash(k + b.i) * .6, r = 5.5 + hash(k * 3) * 2.5;
    p.position.set(Math.cos(a) * r * 1.35, Math.sin(a) * r * .62 + .4, -2 + hash(k * 7) * 5); G.add(p); p.userData.it = it; return p; });
  const dock = panel(9, 1.2, 900); dock.position.set(0, -6.2, -1); G.add(dock);
  const cam = rig(b); const ts = list.map((it, k) => at(b, it.at, k, n));
  return async (T, lt) => {
    cam(lt); { const u = bg.userData, x = u.x; x.fillStyle = '#e9e9ea'; x.fillRect(0, 0, u.W, u.H); await pic(x, b.media, lt, u.W * .2, 0, u.W * .6, u.H, {blur: 26}); flush(bg); }
    for (let k = 0; k < n; k++) { const p = P[k], u = p.userData, x = u.x, it = u.it; x.clearRect(0, 0, u.W, u.H); const a = appear(T, ts[k], .4);
      x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 18; x.fillStyle = '#fff'; x.fillRect(30, 8, u.W - 60, u.W - 60); x.shadowColor = 'transparent'; await pic(x, it.media, lt + k, 36, 14, u.W - 72, u.W - 72);
      x.font = TIGHT(24, 700); x.fillStyle = '#fff'; x.textAlign = 'center'; x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 8; wrap(x, lat(it.t || '').toUpperCase(), u.W - 10).slice(0, 2).forEach((l, q) => x.fillText(l, u.W / 2, u.W - 14 + 30 + q * 27)); x.shadowColor = 'transparent';
      p.material.opacity = a; p.scale.setScalar(.6 + .4 * spring(a * 1.2)); p.lookAt(CAM.position); flush(p); }
    { const u = dock.userData, x = u.x; x.clearRect(0, 0, u.W, u.H); x.fillStyle = 'rgba(210,212,218,.75)'; rr(x, 0, 0, u.W, u.H, 26); x.fill();
      const ic = arr(b.dock || ['Tx', 'Wl', 'Ar', '!', 'Nt', 'Ph', 'Ms', 'Bn']); const tc = ['#2a2a6e', '#0c2a46', '#3a1408', '#f2c230', '#fff6c8', '#ff7aa8', '#6d4cff', '#2f7bff'];
      ic.forEach((t, q) => { const X = 30 + q * (u.W - 60) / ic.length; x.fillStyle = tc[q % tc.length]; rr(x, X, 14, 72, 72, 16); x.fill(); T2(x, t, X + 36, 62, TIGHT(26, 700), fgFor(tc[q % tc.length]), 'center'); }); flush(dock); }
    return headline(b, T, {size: 96}) + frame(b);
  };
};

// =============== NOSIGNAL — accent: blue "no signal" monitors, one word (silence, cut-off, dead end) ===============
SCENES.nosignal = async (s, b, setPost) => {
  const G = await stage(s, b, setPost); const scr = [];
  for (let k = 0; k < 6; k++) { const p = panel(2.6, 6.2, 300); const x = p.userData.x; x.fillStyle = C.accent; x.fillRect(0, 0, 300, 715); x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 3;
    for (let q = 1; q < 4; q++) { x.beginPath(); x.moveTo(0, q * 178); x.lineTo(300, q * 178); x.stroke(); } T2(x, 'no signal', 150, 280 + (k % 2) * 120, MONO(30, 500), '#fff', 'center'); flush(p);
    p.material.depthWrite = true; p.position.set((k - 2.5) * 3.4 + (hash(k) - .5), (hash(k * 2) - .5) * 1.5, -1 - hash(k * 3) * 4); p.rotation.y = (hash(k * 5) - .5) * 40 * DEG; p.rotation.z = (hash(k * 6) - .5) * 12 * DEG; G.add(p); scr.push(p); }
  const cam = rig(b);
  return async (T, lt) => {
    cam(lt); scr.forEach((p, k) => { p.material.opacity = appear(T, b.s + .1 + k * .08, .2) * (hash(Math.floor(T * 12) + k) > .06 ? 1 : .3); });
    const word = esc(arr(b.title)[0] || 'No signal.'); const sh = (hash(Math.floor(T * 24)) - .5) * 8; const a = appear(T, at(b, arr(b.titleAt)[0], 0, 1), .25);
    return `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;opacity:${a}"><div style="font:italic 900 ${b.size || 230}px Inter;letter-spacing:-.03em;color:#fff;text-shadow:${sh}px 0 0 ${C.accent2},${-sh}px 0 0 #ff2b39">${word}</div></div>` + frame(b);
  };
};

// =============== GLITCH — accent: one huge number / word sliced and shaking ===============
SCENES.glitch = async (s, b, setPost) => {
  const G = await stage(s, b, setPost); const cam = rig(b);
  return async (T, lt) => {
    cam(lt); FX.gl = Math.max(FX.gl, .25 * cl(1 - (T - at(b, arr(b.titleAt)[0], 0, 1)) / .5)); const word = esc(arr(b.title)[0] || '!'); const t0 = at(b, arr(b.titleAt)[0], 0, 1);
    const p = eo((T - t0) / .3); const sz = (b.size || 300) * (1.25 - .25 * p); let h = '';
    for (let q = 0; q < 7; q++) { const y0 = q / 7 * 100, y1 = 100 - (q + 1) / 7 * 100, dx = (hash(q * 7 + Math.floor(T * 10)) - .5) * 60 * (1 - p * .7);
      h += `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;clip-path:inset(${y0}% 0 ${y1}% 0);transform:translateX(${dx}px)"><span style="font:italic 900 ${sz}px Inter;letter-spacing:-.04em;color:${q % 3 === 1 ? C.accent2 : C.ink}">${word}</span></div>`; }
    return `<div style="position:absolute;inset:0;opacity:${p}">${h}</div>` + frame(b);
  };
};

// =============== END ===============
SCENES.end = async (s, b, setPost) => {
  const G = await stage(s, b, setPost); const cam = rig(b);
  return async (T, lt) => { cam(lt); return headline(b, T, {center: true, size: b.size || 130}).replace('text-align:center', 'text-align:center;white-space:nowrap') +
    `<div style="position:absolute;left:0;right:0;bottom:120px;text-align:center;font:500 20px 'JetBrains Mono';letter-spacing:.18em;text-transform:uppercase;color:${C.ink};opacity:${appear(T, b.s + .8)}">${esc(b.sub || 'to be continued')}</div>` + frame(b); };
};
