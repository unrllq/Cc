// SELEBA engine core: three.js renderer, materials, 3D type, media planes, helpers, scene loop.
import * as THREE from 'three';
import {TTFLoader} from 'three/addons/loaders/TTFLoader.js';
import {Font} from 'three/addons/loaders/FontLoader.js';
import {TextGeometry} from 'three/addons/geometries/TextGeometry.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
export {THREE, RoundedBoxGeometry};

export const PLAN = window.PLAN;
export const FPS = PLAN.fps || 24, W = 1920, H = 1080;
export const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
export const eo = t => 1 - Math.pow(1 - cl(t), 3);
export const eio = t => { t = cl(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const eb = t => { t = cl(t); const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
export const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ---------- renderer ----------
export const R = new THREE.WebGLRenderer({antialias: true, preserveDrawingBuffer: true});
R.setPixelRatio(1); R.setSize(W, H); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.outputColorSpace = THREE.SRGBColorSpace;
document.body.insertBefore(R.domElement, document.getElementById('c2d'));
export const CAM = new THREE.PerspectiveCamera(32, W / H, .05, 400);
export const C2D = document.getElementById('c2d').getContext('2d');
export const OV = document.getElementById('ov');

function makeEnv() {
  const es = new THREE.Scene();
  es.add(new THREE.Mesh(new THREE.SphereGeometry(60, 64, 32), new THREE.ShaderMaterial({side: THREE.BackSide,
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 p;void main(){float y=p.y;vec3 c;if(y>0.){c=mix(vec3(.02),vec3(1.0),smoothstep(.02,.45,y));c=mix(c,vec3(.75,.8,1.),smoothstep(.6,1.,y));}else{c=mix(vec3(.75,.7,.8),vec3(.03),smoothstep(-.01,-.35,y));}gl_FragColor=vec4(c,1.);}'})));
  [[0, 10, -25, 26, 3], [22, 4, -6, 18, 2], [-22, 6, 4, 18, 2.5], [0, -3, 24, 30, 1.2]].forEach(([x, y, z, w, h]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: 0xffffff, side: 2})); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); });
  return new THREE.PMREMGenerator(R).fromScene(es, 0.02).texture;
}
export const ENV = makeEnv();

// ---------- palette & materials ----------
export const C = {pink: '#ff5aa8', hot: '#ff2fb3', blush: '#ffc2dd', acid: '#e6ff3a', lime: '#39ff14', blue: '#2f4bff', red: '#ff2b2b',
  night: '#140a12', grey: '#e9e9ec', orange: '#ff6a13', purple: '#8a5cff', cyan: '#22e6ff', white: '#ffffff', black: '#0a0a0a'};
export const col = c => (c && C[c]) || c || '#ffffff';
export const M = {
  chrome: () => new THREE.MeshPhysicalMaterial({color: '#fff', metalness: 1, roughness: .06, envMapIntensity: 1.4}),
  chromeTint: c => new THREE.MeshPhysicalMaterial({color: col(c), metalness: 1, roughness: .12, envMapIntensity: 1.5}),
  puffy: c => new THREE.MeshPhysicalMaterial({color: col(c), roughness: .32, clearcoat: 1, clearcoatRoughness: .08, sheen: .6, sheenColor: new THREE.Color('#fff'), envMapIntensity: 1.1}),
  gloss: c => new THREE.MeshPhysicalMaterial({color: col(c), roughness: .18, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1}),
  matte: c => new THREE.MeshStandardMaterial({color: col(c), roughness: .8}),
  basic: c => new THREE.MeshBasicMaterial({color: col(c)}),
  glass: c => new THREE.MeshPhysicalMaterial({color: col(c), roughness: .05, transmission: .9, thickness: .5, ior: 1.4, clearcoat: 1, envMapIntensity: 1.2}),
  frost: c => new THREE.MeshPhysicalMaterial({color: col(c), roughness: .45, transmission: .85, thickness: .3, ior: 1.3, envMapIntensity: 1, transparent: true, opacity: .92}),
};
// material by name: "chrome" | "chrome:#hex" | "puffy:pink" | "gloss:acid" ...
export function mat(spec, dflt = 'chrome') {
  spec = spec || dflt; const [k, c] = spec.split(':');
  if (k === 'chrome') return c ? M.chromeTint(c) : M.chrome();
  return (M[k] || M.gloss)(c || '#fff');
}

// ---------- fonts ----------
const FONTS = {};
export const F2 = {mono: '"IBM Plex Mono"', osw: 'Oswald', unb: 'Unbounded', ser: '"PT Serif"', dela: '"Dela Gothic One"', arch: '"Archivo Black"', bagel: '"Bagel Fat One"', climate: '"Climate Crisis"'};
export async function loadFonts() {
  const L = new TTFLoader();
  for (const n of ['archivo', 'bagel', 'climate', 'unbounded']) FONTS[n] = new Font(await L.loadAsync('../assets/f3d/' + n + '.woff'));
  for (const f of ['700 40px Oswald', '900 40px Unbounded', 'italic 40px "PT Serif"', '600 40px "IBM Plex Mono"', '40px "Dela Gothic One"', '40px "Archivo Black"', '40px "Bagel Fat One"', '40px "Climate Crisis"'])
    await document.fonts.load(f, 'АБВ abc');
}
// 3D fonts are Latin-only: transliterate Cyrillic so nothing renders as tofu.
const TR = {а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'yo',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'ts',ч:'ch',ш:'sh',щ:'sch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'};
export const lat = s => String(s).split('').map(ch => { const l = ch.toLowerCase(); if (TR[l] === undefined) return ch; const r = TR[l]; return ch === l ? r : r.toUpperCase(); }).join('');
const GEO = {};
export function T3(txt, o = {}) {
  txt = lat(txt).toUpperCase(); const f = o.font || 'archivo', sz = o.size || 1, key = [txt, f, sz, o.puff, o.depth].join('|');
  let g = GEO[key];
  if (!g) { const pf = o.puff;
    g = new TextGeometry(txt, {font: FONTS[f], size: sz, height: o.depth ?? (pf ? sz * .18 : sz * .25), curveSegments: o.seg || 8, bevelEnabled: true,
      bevelThickness: pf ? sz * .16 : sz * .04, bevelSize: pf ? sz * .11 : sz * .025, bevelSegments: pf ? 9 : 3});
    g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.max.x + b.min.x) / 2, -(b.max.y + b.min.y) / 2, -(b.max.z + b.min.z) / 2); GEO[key] = g; }
  const m = new THREE.Mesh(g, o.mat || M.chrome()); m.userData.cached = true;
  g.computeBoundingBox(); m.userData.w = g.boundingBox.max.x * 2; return m;
}
// fit 3D text to a max width
export function T3fit(txt, maxW, o = {}) { let m = T3(txt, o); if (m.userData.w > maxW) { const s = (o.size || 1) * maxW / m.userData.w; m = T3(txt, {...o, size: +s.toFixed(3)}); } return m; }

// ---------- textures / media ----------
const IMG = {};
export function img(url) { if (!IMG[url]) IMG[url] = new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = url; }); return IMG[url]; }
export let PENDING = [];
export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData = {canvas: c, ctx: x}; return t; }
export function cover(x, im, X, Y, w, h, ax = .5, ay = .5) { if (!im) return; const r = Math.max(w / im.width, h / im.height); const sw = w / r, sh = h / r;
  x.drawImage(im, (im.width - sw) * ax, (im.height - sh) * ay, sw, sh, X, Y, w, h); }
export function rr(x, X, Y, w, h, r) { r = Math.min(r, w / 2, h / 2); x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
export function txt(x, s, X, Y, font, c, align = 'left') { x.font = font; x.fillStyle = c; x.textAlign = align; x.textBaseline = 'alphabetic'; x.fillText(s, X, Y); }
const ALPHA = {};
function roundAlpha(w, h, r) { return canvasTex(w, h, x => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; rr(x, 0, 0, w, h, r); x.fill(); }); }

// media refs: "clip:NAME" | "img:FILE" | "#hex"/gradient color
export function media(ref) { if (!ref) return null; const m = PLAN.media[ref]; if (!m) console.error('unknown media', ref); return m || null; }
export function aspectOf(ref) { const m = media(ref); return m ? m.w / m.h : 16 / 9; }
// url for frame of a clip at local time lt (seconds). loop: ping-pong so it never jumps.
export function frameUrl(ref, lt = 0, start = 0, mode = 'pp') {
  const m = media(ref); if (!m) return null; if (m.type === 'img') return m.url;
  const n = m.n; let i = Math.floor((start + lt) * FPS);
  if (mode === 'pp') { const p = 2 * (n - 1); i = ((i % p) + p) % p; if (i >= n) i = p - i; } else i = cl(i, 0, n - 1);
  return `${m.dir}/${String(i + 1).padStart(4, '0')}.jpg`;
}
// plane showing media with object-fit:cover inside w×h, optional rounded corners
export function mediaPlane(ref, w, h, o = {}) {
  const asp = aspectOf(ref); if (!h) h = w / asp;
  const t = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace;
  const rK = o.r ? `${(w / h).toFixed(3)}|${(o.r / w).toFixed(3)}` : null;
  if (rK && !ALPHA[rK]) ALPHA[rK] = roundAlpha(512, Math.round(512 * h / w), Math.round(512 * o.r / w));
  const material = new THREE.MeshBasicMaterial({map: t, transparent: !!o.r || o.opacity !== undefined, alphaMap: rK ? ALPHA[rK] : null, toneMapped: false, side: THREE.DoubleSide});
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  // cover crop via uv repeat/offset
  const pa = w / h; if (asp > pa) { t.repeat.set(pa / asp, 1); t.offset.set((1 - pa / asp) / 2, 0); } else { t.repeat.set(1, asp / pa); t.offset.set(0, (1 - asp / pa) / 2); }
  m.userData.ref = ref;
  m.userData.set = (lt = 0, start = o.start || 0, mode = o.mode || 'pp') => { const url = frameUrl(m.userData.ref, lt, start, mode); if (!url || m.userData.url === url) return; m.userData.url = url;
    PENDING.push(img(url).then(i => { if (i) { t.image = i; t.needsUpdate = true; } })); };
  m.userData.set(0); return m;
}
export function cardPlane(w, h, pxw, draw, o = {}) { const pxh = Math.round(pxw * h / w); const t = canvasTex(pxw, pxh, draw);
  const mt = new THREE.MeshBasicMaterial({map: t, transparent: true, toneMapped: false, side: THREE.DoubleSide, depthWrite: o.dw ?? true});
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mt); m.userData.tex = t; return m; }

// ---------- backgrounds ----------
export function bgGrad(c1, c2, ang = 160) { return canvasTex(1024, 576, (x, w, h) => { const g = x.createLinearGradient(0, 0, w * Math.cos(ang * Math.PI / 180) + w / 2, h); g.addColorStop(0, col(c1)); g.addColorStop(1, col(c2)); x.fillStyle = g; x.fillRect(0, 0, w, h); }); }
export function posterBG(bg = '#0a0a0a', grid = 'rgba(255,255,255,.16)') { return canvasTex(1920, 1080, (x, w, h) => { x.fillStyle = col(bg); x.fillRect(0, 0, w, h); x.strokeStyle = grid; x.lineWidth = 2;
  for (let i = 0; i <= w; i += 160) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); } for (let j = 0; j <= h; j += 160) { x.beginPath(); x.moveTo(0, j); x.lineTo(w, j); x.stroke(); } }); }
export function streaksTex() { return canvasTex(1920, 1080, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); const cols = [['#39ff14', '#22e6ff'], ['#ff2fb3', '#ff7a1a'], ['#8a5cff', '#ff2fb3'], ['#ff2b2b', '#ffe23a']];
  cols.forEach(([a, b], k) => { x.save(); x.translate(k * 520 - 120, 0); x.transform(1, 0, -.45, 1, 0, 0); const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g;
    x.beginPath(); x.moveTo(200, -50); x.bezierCurveTo(420, 300, 180, 700, 380, 1150); x.lineTo(560, 1150); x.bezierCurveTo(360, 700, 600, 300, 380, -50); x.fill(); x.restore(); }); }); }
// bg spec: "#hex" | "grad:c1:c2" | "poster:#bg" | "streaks" | "clip:NAME" (blurred handled by scene)
const GRADS = {pink: ['#ff9fd0', '#ff2fb3'], acid: ['#f4ff9a', '#9dff2f'], blue: ['#2f4bff', '#8a5cff'], night: ['#1a0b16', '#000'], sunset: ['#ffb36b', '#ff2fb3'], grey: ['#f2f2f4', '#cfd0d6'], red: ['#ff6a6a', '#b0001a'], mint: ['#c8fff0', '#22e6ff']};
export function setBg(s, spec) {
  spec = spec || 'poster';
  if (spec === 'streaks') { s.background = streaksTex(); return; }
  if (spec.startsWith('poster')) { const c = spec.split(':')[1] || '#0a0a0a'; s.background = posterBG(c, c === '#0a0a0a' || col(c).toLowerCase() < '#888' ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.12)'); return; }
  if (spec.startsWith('grad')) { const p = spec.split(':'); const g = GRADS[p[1]]; s.background = g ? bgGrad(g[0], g[1]) : bgGrad(p[1] || C.pink, p[2] || C.hot); return; }
  s.background = new THREE.Color(col(spec));
}

// ---------- objects ----------
export function phone(ref, h = 4, o = {}) {
  const g = new THREE.Group(); const w = h * .48;
  g.add(new THREE.Mesh(new RoundedBoxGeometry(w, h, .22, 6, w * .14), o.mat || M.gloss('#16161a')));
  const sc = ref ? mediaPlane(ref, w * .9, h * .94, {r: w * .11}) : cardPlane(w * .9, h * .94, 400, (x, W2, H2) => { x.fillStyle = '#111'; rr(x, 0, 0, W2, H2, 40); x.fill(); });
  sc.position.z = .112; g.add(sc); g.userData.screen = sc;
  const isl = new THREE.Mesh(new RoundedBoxGeometry(w * .3, h * .03, .02, 3, h * .015), M.basic('#000')); isl.position.set(0, h * .43, .125); g.add(isl); return g;
}
export function star4(r = 1, mt) { const s = new THREE.Shape(); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + Math.PI / 2, rr2 = k % 2 ? r * .28 : r; const x = Math.cos(a) * rr2, y = Math.sin(a) * rr2; k ? s.lineTo(x, y) : s.moveTo(x, y); }
  const g = new THREE.ExtrudeGeometry(s, {depth: r * .15, bevelEnabled: true, bevelThickness: r * .12, bevelSize: r * .08, bevelSegments: 6}); g.center(); return new THREE.Mesh(g, mt || M.chrome()); }
export function pill(w, h, d, mt, r) { const s = new THREE.Shape(); r = r ?? h / 2; const x0 = -w / 2, y0 = -h / 2; s.moveTo(x0 + r, y0); s.lineTo(x0 + w - r, y0); s.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r); s.lineTo(x0 + w, y0 + h - r); s.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h); s.lineTo(x0 + r, y0 + h); s.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
  const g = new THREE.ExtrudeGeometry(s, {depth: d, bevelEnabled: true, bevelThickness: d * .5, bevelSize: Math.min(h, w) * .06, bevelSegments: 6, curveSegments: 24}); g.center(); return new THREE.Mesh(g, mt); }
// keychain tag: chrome plate + 3D text + ring
export function tag(t, o = {}) { const g = new THREE.Group(); const fs = o.size || .5; const tm = T3(t, {font: o.font || 'archivo', size: fs, mat: o.tmat || M.gloss(C.red), depth: fs * .18}); const w = tm.userData.w + fs * 1.4, h = fs * 2;
  g.add(pill(w, h, .15, o.base || M.chrome(), o.r ?? h * .35)); tm.position.z = .22; g.add(tm);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(h * .22, h * .05, 16, 40), M.chrome()); ring.position.set(-w / 2 - h * .05, h * .25, 0); g.add(ring); g.userData.w = w; return g; }
export function chain(points, n, mt) { const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))); const g = new THREE.Group(); const geo = new THREE.TorusGeometry(.09, .028, 10, 24); geo.scale(1.6, 1, 1);
  for (let k = 0; k < n; k++) { const u = k / (n - 1); const p = curve.getPointAt(u), tg = curve.getTangentAt(u); const m = new THREE.Mesh(geo, mt || M.chrome()); m.position.copy(p); m.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), tg); m.rotateX(k % 2 ? Math.PI / 2 : 0); g.add(m); } return g; }
export function ribbon(points, cols, rad = .35, seg = 200) { const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))); const geo = new THREE.TubeGeometry(curve, seg, rad, 24, false);
  const cc = cols.map(c => new THREE.Color(col(c))); const cs = []; const pos = geo.attributes.position; const segs = 25;
  for (let i = 0; i < pos.count; i++) { const u = Math.floor(i / segs) / seg; const f = u * (cc.length - 1); const a = Math.floor(f), b = Math.min(a + 1, cc.length - 1); const c = cc[a].clone().lerp(cc[b], f - a); cs.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); return new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({vertexColors: true, roughness: .25, clearcoat: 1, envMapIntensity: .6, emissive: '#222'})); }
export function blob(r, c) { const g = new THREE.IcosahedronGeometry(r, 5); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); const n = 1 + .18 * Math.sin(v.x * 3.1) * Math.cos(v.y * 2.7) + .12 * Math.sin(v.z * 4.3); v.multiplyScalar(n); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return new THREE.Mesh(g, M.puffy(c)); }
// app-store style card painter
export function appCard(o) { return (x, w, h) => { x.fillStyle = col(o.bg) || '#fff'; rr(x, 0, 0, w, h, w * .07); x.fill(); x.save(); rr(x, 0, 0, w, h, w * .07); x.clip();
  if (o.photo) cover(x, o.photo, 0, o.py ?? h * .42, w, h - (o.py ?? h * .42)); o.draw && o.draw(x, w, h); x.restore(); }; }

// ---------- animation helpers ----------
export const pop = (o, T, t0, s = 1, d = .45) => { const p = eb((T - t0) / d); o.scale.setScalar(Math.max(.0001, p * s)); o.visible = T >= t0; };
export const fly = (o, T, t0, from, to, d = .6) => { const p = eo((T - t0) / d); o.position.set(lerp(from[0], to[0], p), lerp(from[1], to[1], p), lerp(from[2], to[2], p)); o.visible = T >= t0; };
export const spin = (o, T, sp = .4, amp = .25) => { o.rotation.y = Math.sin(T * sp) * amp; o.rotation.x = Math.cos(T * sp * .8) * amp * .3; };
export function setCam(p, t, roll = 0, fov = 32) { const ZK = PLAN.zk || 1.32; p = [t[0] + (p[0] - t[0]) * ZK, t[1] + (p[1] - t[1]) * ZK, t[2] + (p[2] - t[2]) * ZK];
  CAM.position.set(...p); CAM.up.set(Math.sin(roll), Math.cos(roll), 0); CAM.lookAt(...t); if (CAM.fov !== fov) { CAM.fov = fov; CAM.updateProjectionMatrix(); } }
export function orbit(r, ang, h, t = [0, 0, 0]) { return [t[0] + Math.sin(ang) * r, t[1] + h, t[2] + Math.cos(ang) * r]; }
// standard orbit camera that every 3D scene uses unless it needs its own: push-in + slow swing
export function camOrbit(b, lt, o = {}) { const d = b.e - b.s; const r0 = o.r0 ?? 11, r1 = o.r1 ?? 8.6, a0 = o.a0 ?? -.4, a1 = o.a1 ?? .35, h0 = o.h0 ?? 1.2, h1 = o.h1 ?? .2; const t = o.t || [0, 0, 0];
  setCam(orbit(lerp(r0, r1, eo(lt / Math.min(3, d))), lerp(a0, a1, eio(lt / d)) * (b.i % 2 ? -1 : 1), lerp(h0, h1, eo(lt / Math.min(4, d))), t), t, Math.sin(lt * .9) * .02); }

// ---------- word timing ----------
// at(b, key, k, n): when to reveal element k of n. key: string → time that word is spoken; number → seconds from beat start; undefined → stagger across beat.
export function wordT(b, needle) { needle = String(needle).toLowerCase(); for (const [w, t] of b.words) if (w.includes(needle)) return t; return null; }
export function at(b, key, k = 0, n = 1) {
  if (typeof key === 'number') return b.t0 + key;
  if (typeof key === 'string') { const t = wordT(b, key); if (t !== null) return t - .08; }
  const span = Math.max(.6, b.t1 - b.t0); return b.t0 + span * (n > 1 ? .05 + .75 * k / (n - 1) : .05);
}

// ---------- scene loop ----------
export const SCENES = {};   // registry: name → async (s, b) => upd(T, lt, left)
let SCN = null, CUR = -1, UPD = null, POST = null;
const BEATS = PLAN.beats;
async function build(k) {
  if (SCN) SCN.traverse(o => { if (o.geometry && !o.userData.cached) o.geometry.dispose(); });
  SCN = new THREE.Scene(); SCN.environment = ENV; SCN.add(CAM); CAM.clear();
  SCN.add(new THREE.AmbientLight(0xffffff, .35)); const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(4, 6, 8); SCN.add(dl);
  const dl2 = new THREE.DirectionalLight(0xffc2ee, .7); dl2.position.set(-6, -2, 4); SCN.add(dl2);
  const b = BEATS[k]; const fn = SCENES[b.scene] || SCENES.title; POST = null;
  UPD = await fn(SCN, b, p => { POST = p; }); CUR = k;
}
export function overlayTitle(b, T) { // optional small caption chip from beat.chip
  if (!b.chip) return '';
  const p = eo((T - b.t0) / .4);
  return `<div style="position:absolute;left:70px;bottom:${60 + 30 * (1 - p)}px;opacity:${p};font:600 30px 'IBM Plex Mono';color:#111;background:${col(b.chipColor || 'acid')};padding:10px 20px;border-radius:40px;letter-spacing:1px">${b.chip}</div>`;
}
function TRANS(tr, p, k, inn) { const cols = ['#ff2fb3', '#e6ff3a', '#2f4bff', '#39ff14', '#ff6a13'];
  if (tr === 'flash') return `<div style="position:absolute;inset:0;background:#fff;opacity:${p * .9}"></div>`;
  if (tr === 'bars') { let h = ''; for (let i = 0; i < 5; i++) { const d = cl(p * 1.4 - i * .08); h += `<div style="position:absolute;top:0;bottom:0;left:${i * 20}%;width:20.2%;background:linear-gradient(180deg,${cols[(i + k) % 5]},${cols[(i + k + 2) % 5]});transform:scaleY(${d});transform-origin:${inn ? 'top' : 'bottom'}"></div>`; } return h; }
  if (tr === 'iris') return `<div style="position:absolute;left:50%;top:50%;width:${p * 2400}px;height:${p * 2400}px;margin:-${p * 1200}px 0 0 -${p * 1200}px;border-radius:50%;background:${cols[k % 5]}"></div>`;
  if (tr === 'glitch') { let h = ''; for (let i = 0; i < 9; i++) { const y = hash(i + k * 13) * 100, hh = 2 + hash(i * 7 + k) * 9; h += `<div style="position:absolute;left:0;right:0;top:${y}%;height:${hh}%;background:${cols[(i + k) % 5]};opacity:${p * .85};transform:translateX(${(hash(i * 3) - .5) * 400 * p}px)"></div>`; } return h; }
  return ''; }
const RT = new THREE.WebGLRenderTarget(W, H, {samples: 4});
const POSTS = {
  fisheye: 'uniform sampler2D t;varying vec2 v;void main(){vec2 p=v*2.-1.;float r=max(abs(p.x),abs(p.y));float e=smoothstep(.55,1.05,r);float k=.3*e;vec2 d=p/(1.+k*r*r);vec2 u=d*.5+.5;vec2 o=normalize(p+1e-5)*e*.012;gl_FragColor=vec4(texture2D(t,u+o).r,texture2D(t,u).g,texture2D(t,u-o).b,1.);}',
  rgb: 'uniform sampler2D t;uniform float a;varying vec2 v;void main(){vec2 o=vec2(a,0.);gl_FragColor=vec4(texture2D(t,v+o).r,texture2D(t,v).g,texture2D(t,v-o).b,1.);}',
};
const PQ = {}; const ORTHO = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
function postPass(name, uni = {}) { if (!PQ[name]) { const s = new THREE.Scene(); const m = new THREE.ShaderMaterial({uniforms: {t: {value: RT.texture}, a: {value: 0}}, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: POSTS[name].replace(/}$/, '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}')});
  s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); PQ[name] = {s, m}; } const q = PQ[name]; for (const k in uni) q.m.uniforms[k].value = uni[k]; return q; }

window.renderAt = async function (f) {
  const T = f / FPS; let k = 0; for (let i = 0; i < BEATS.length; i++) if (T >= BEATS[i].s) k = i;
  if (k !== CUR) await build(k);
  const b = BEATS[k]; const lt = T - b.s; const left = b.e - T;
  PENDING = []; C2D.clearRect(0, 0, W, H); C2D.save();
  let ovh = '';
  const extra = await UPD(T, lt, left); if (typeof extra === 'string') ovh += extra;
  C2D.restore();
  const wIn = cl(1 - lt / .32), wOut = cl(1 - left / .22); const w = Math.max(eio(wIn), eio(wOut));
  const trOut = b.tr || ['bars', 'iris', 'flash', 'glitch'][k % 4], trIn = k > 0 ? (BEATS[k - 1].tr || ['bars', 'iris', 'flash', 'glitch'][(k - 1) % 4]) : 'none';
  if (w > 0 && !b.still) { const dir = (k % 2 ? 1 : -1); CAM.rotateY(dir * w * .3 * (wIn > 0 ? 1 : -1)); CAM.rotateZ(dir * w * .05); }
  if (wOut > 0 && trOut !== 'none' && k < BEATS.length - 1) ovh += TRANS(trOut, eio(wOut), k);
  if (wIn > 0 && k > 0 && trIn !== 'none') ovh += TRANS(trIn, 1 - eio(1 - wIn), k, true);
  ovh += overlayTitle(b, T);
  OV.innerHTML = ovh;
  await Promise.all(PENDING);
  const glitch = (trOut === 'glitch' ? eio(wOut) : 0) + (trIn === 'glitch' ? eio(wIn) : 0);
  const post = POST || (glitch > 0.02 ? {name: 'rgb', a: .02 * glitch} : null);
  if (post) { R.setRenderTarget(RT); R.render(SCN, CAM); R.setRenderTarget(null); const q = postPass(post.name, {a: post.a || 0}); R.render(q.s, ORTHO); }
  else R.render(SCN, CAM);
  return 1;
};
window.loadAll = async () => { await loadFonts(); await import('./scenes.js'); window.ready = true; };
