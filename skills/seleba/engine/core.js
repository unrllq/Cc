// SELEBA engine core — style DIMENSION: everything happens inside a living digital world.
// Dark void, point-cloud terrain, floating browser tabs at angles, scans, encrypted text, node links; mono + heavy italic type;
// chip HUD on top, glitch cuts, camera flies between scenes through one shared world.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
export {THREE, RoundedBoxGeometry};

export const PLAN = window.PLAN;
export const FPS = PLAN.fps || 24, W = 1920, H = 1080;
export const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
export const eo = t => 1 - Math.pow(1 - cl(t), 3);
export const eio = t => { t = cl(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const quint = t => { t = cl(t); return t < .5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2; };
export const spring = t => { t = Math.max(0, t); return 1 - Math.exp(-6.5 * t) * Math.cos(9 * t); };   // springy settle
export const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ---------- design tokens ----------
export const C = {hot: '#ff7a1a', paper: '#f3f1ec', ink: '#0b0b0b', cream: '#f7f3ee', red: '#f2140c', teal: '#62c8d4', orange: '#e6511b', blue: '#2a2df4',
  neon: '#3b8fef', lilac: '#b9a6ff', grey: '#4e4e50', fog: '#e9e9ec', white: '#ffffff', black: '#000000', table: '#090a08', lime: '#d2e82e', muted: 'rgba(11,11,11,.55)'};
// ---- episode theme: one palette per video, every scene reads it ----
// PLAN.theme: preset name or {paper, ink, accent, accent2, dark}. accent = main signal colour (helix/end fields, transitions,
// keyboard keys, neon, LED, liquid glow); accent2 = interaction colour (cursor disc, chart, chat bubbles, folder tint); dark = deep field.
export const THEMES = {
  void:    {paper: '#05060a', ink: '#e8ebf1', accent: '#3346ff', accent2: '#a6f5a0', dark: '#000000', hot: '#ff7a1a'},
  toxic:   {paper: '#050705', ink: '#e9efe6', accent: '#b6ff3a', accent2: '#ff2b39', dark: '#000000', hot: '#ff7a1a'},
  thermal: {paper: '#06070a', ink: '#eef0f4', accent: '#ff7a1a', accent2: '#8fd8ff', dark: '#000000', hot: '#ffd23a'},
  pink:    {paper: '#08050a', ink: '#f4eaf1', accent: '#ff3fa4', accent2: '#8fb4ff', dark: '#000000', hot: '#ff7a1a'},
  money:   {paper: '#070604', ink: '#f2eee4', accent: '#ffcf4a', accent2: '#3ddc84', dark: '#000000', hot: '#ff7a1a'},
  noir:    {paper: '#060606', ink: '#ededed', accent: '#ffffff', accent2: '#ff2b39', dark: '#000000', hot: '#ff7a1a'},
};
{ const th = typeof PLAN.theme === 'object' ? {...THEMES.void, ...PLAN.theme} : (THEMES[PLAN.theme] || THEMES.void);
  Object.assign(C, {paper: th.paper, ink: th.ink, accent: th.accent, accent2: th.accent2, dark: th.dark, hot: th.hot || '#ff7a1a'}); }
// tints of a colour for glows (neon / LED / liquid): [-2 darkest … +2 lightest]
export function tones(hex) { const c = new THREE.Color(hex); const hsl = {}; c.getHSL(hsl);
  return [-.32, -.18, 0, .16, .3].map(d => '#' + new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * (d < 0 ? 1 : .8)), Math.max(.05, Math.min(.92, hsl.l + d))).getHexString()); }
export const col = c => (c && C[c]) || c || C.ink;
export const FT = {anton: 'Anton', outfit: '800 1px Outfit', tight: '"Inter Tight"', inter: 'Inter', mono: '"JetBrains Mono"', serif: '"Instrument Serif"', arch: '"Archivo Black"'};
const isDark = c => { const h = col(c).replace('#', ''); if (h.length < 6) return false; const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16); return (r * .3 + g * .59 + b * .11) < 140; };
export const fgFor = bg => isDark(bg) ? '#f4f5f8' : '#0b0b0b';

// ---------- renderer ----------
export const R = new THREE.WebGLRenderer({antialias: true, preserveDrawingBuffer: true, alpha: false});
R.setPixelRatio(1); R.setSize(W, H); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.0; R.outputColorSpace = THREE.SRGBColorSpace;
document.body.insertBefore(R.domElement, document.getElementById('c2d'));
export const CAM = new THREE.PerspectiveCamera(32, W / H, .05, 400);
export const C2D = document.getElementById('c2d').getContext('2d');
export const OV = document.getElementById('ov');
function makeEnv() {   // soft studio for metal / plastic
  const es = new THREE.Scene();
  es.add(new THREE.Mesh(new THREE.SphereGeometry(60, 48, 24), new THREE.ShaderMaterial({side: THREE.BackSide, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 p;void main(){vec3 c=mix(vec3(.55),vec3(1.),smoothstep(-.2,.8,p.y));gl_FragColor=vec4(c,1.);}'})));
  [[0, 12, -20, 30, 4], [20, 6, 0, 16, 3]].forEach(([x, y, z, w, h]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: 0xffffff, side: 2})); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); });
  return new THREE.PMREMGenerator(R).fromScene(es, .03).texture;
}
export const ENV = makeEnv();
export const M = {
  plastic: c => new THREE.MeshStandardMaterial({color: col(c), roughness: .45, metalness: .03}),
  alu: c => new THREE.MeshStandardMaterial({color: col(c || '#d0d2d7'), metalness: .82, roughness: .24, envMapIntensity: 1.4}),
  matte: c => new THREE.MeshStandardMaterial({color: col(c), roughness: .9}),
  frost: c => new THREE.MeshPhysicalMaterial({color: col(c), roughness: .5, transmission: .7, thickness: .2, ior: 1.3, transparent: true, opacity: .9, envMapIntensity: .8}),
  basic: c => new THREE.MeshBasicMaterial({color: col(c), toneMapped: false}),
};
export async function loadFonts() {
  for (const f of ['400 40px Anton', '800 40px Outfit', '500 40px "Inter Tight"', '600 40px "Inter Tight"', '700 40px "Inter Tight"', '800 40px "Inter Tight"', '400 40px Inter', '900 40px Inter',
    '400 40px "JetBrains Mono"', '500 40px "JetBrains Mono"', '700 40px "JetBrains Mono"', '400 40px "Instrument Serif"', 'italic 400 40px "Instrument Serif"', '40px "Archivo Black"'])
    await document.fonts.load(f, 'АБВ abc 123');
}
// screen type is Latin/English; transliterate stray Cyrillic so the display faces never fall back
const TR = {а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'yo',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'ts',ч:'ch',ш:'sh',щ:'sch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'};
export const lat = s => String(s ?? '').split('').map(ch => { const l = ch.toLowerCase(); if (TR[l] === undefined) return ch; const r = TR[l]; return ch === l ? r : r.toUpperCase(); }).join('');
export const esc = s => lat(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// ---------- media ----------
const IMG = {};
export function img(url) { if (!url) return Promise.resolve(null); if (!IMG[url]) IMG[url] = new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = url; }); return IMG[url]; }
export let PENDING = [];
export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData = {canvas: c, ctx: x}; return t; }
export function cover(x, im, X, Y, w, h, ax = .5, ay = .5) { if (!im) return; const r = Math.max(w / im.width, h / im.height); const sw = w / r, sh = h / r; x.drawImage(im, (im.width - sw) * ax, (im.height - sh) * ay, sw, sh, X, Y, w, h); }
export function rr(x, X, Y, w, h, r) { r = Math.min(r, w / 2, h / 2); x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
export function txt(x, s, X, Y, font, c, align = 'left') { x.font = font; x.fillStyle = col(c); x.textAlign = align; x.textBaseline = 'alphabetic'; x.fillText(lat(s), X, Y); }
export function media(ref) { const m = PLAN.media[ref]; if (!m && ref) console.error('unknown media', ref); return m || null; }
export function aspectOf(ref) { const m = media(ref); return m ? m.w / m.h : 16 / 9; }
export function frameUrl(ref, lt = 0, start = 0, mode = 'pp') {
  const m = media(ref); if (!m) return null; if (m.type === 'img') return m.url;
  const n = m.n; let i = Math.floor((start + lt) * FPS);
  if (mode === 'pp') { const p = 2 * (n - 1); i = ((i % p) + p) % p; if (i >= n) i = p - i; } else i = cl(i, 0, n - 1);
  return `${m.dir}/${String(i + 1).padStart(4, '0')}.jpg`;
}
// draw a clip frame into the 2D layer (awaits the image so the frame is deterministic)
export async function drawMedia(ref, lt, X, Y, w, h, o = {}) { const im = await img(frameUrl(ref, lt, o.start || 0)); const x = C2D; x.save();
  if (o.r) { rr(x, X, Y, w, h, o.r); x.clip(); } cover(x, im, X, Y, w, h, .5, o.ay ?? .4); x.restore(); return im; }
const ALPHA = {};
function roundAlpha(w, h, r) { return canvasTex(w, h, x => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; rr(x, 0, 0, w, h, r); x.fill(); }); }
export function mediaPlane(ref, w, h, o = {}) {
  const asp = aspectOf(ref); if (!h) h = w / asp;
  const t = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace;
  const rK = o.r ? `${(w / h).toFixed(3)}|${(o.r / w).toFixed(3)}` : null;
  if (rK && !ALPHA[rK]) ALPHA[rK] = roundAlpha(512, Math.round(512 * h / w), Math.round(512 * o.r / w));
  const mt = new THREE.MeshBasicMaterial({map: t, transparent: true, alphaMap: rK ? ALPHA[rK] : null, toneMapped: false, side: THREE.DoubleSide});
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, o.sx || 1, o.sy || 1), mt);
  const pa = w / h; if (asp > pa) { t.repeat.set(pa / asp, 1); t.offset.set((1 - pa / asp) / 2, 0); } else { t.repeat.set(1, asp / pa); t.offset.set(0, (1 - asp / pa) * .6); }
  m.userData.set = (lt = 0) => { const url = frameUrl(ref, lt, o.start || 0, o.mode || 'pp'); if (!url || m.userData.url === url) return; m.userData.url = url;
    PENDING.push(img(url).then(i => { if (i) { t.image = i; t.needsUpdate = true; } })); };
  m.userData.set(0); return m;
}
export function cardPlane(w, h, pxw, draw) { const t = canvasTex(pxw, Math.round(pxw * h / w), draw);
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map: t, transparent: true, toneMapped: false, side: THREE.DoubleSide})); }
export function setCam(p, t, roll = 0, fov = 32) { CAM.position.set(...p); CAM.up.set(Math.sin(roll), Math.cos(roll), 0); CAM.lookAt(...t); if (CAM.fov !== fov) { CAM.fov = fov; CAM.updateProjectionMatrix(); } }
// plane at z=0 whose size in world units equals pixels/100 when camera is at Z_PX
export const Z_PX = (H / 100 / 2) / Math.tan(16 * Math.PI / 180);

// ---------- timing ----------
export function wordT(b, needle) { needle = String(needle).toLowerCase(); for (const [w, t] of b.words) if (w.includes(needle)) return t; return null; }
export function at(b, key, k = 0, n = 1) {
  if (typeof key === 'number') return b.t0 + key;
  if (typeof key === 'string') { const t = wordT(b, key); if (t !== null) return t - .08; }
  const span = Math.max(.6, b.t1 - b.t0); return b.t0 + span * (n > 1 ? .04 + .7 * k / (n - 1) : .04);
}
export const arr = x => x == null ? [] : Array.isArray(x) ? x : [x];
export const items = x => arr(x).map(v => typeof v === 'string' ? {t: v} : v);

// ---------- typography helpers (HTML, recomputed every frame) ----------
// letters rise out of blur, like the hero intro
export function rise(text, T, t0, o = {}) {
  const st = o.stagger ?? .035, d = o.dur ?? .6; let k = 0;
  return [...lat(text)].map(ch => { const p = eo((T - t0 - (k++) * st) / d);
    if (ch === ' ') return '<span style="display:inline-block;width:.22em"></span>';
    return `<span style="display:inline-block;transform:translateY(${(1 - p) * 60}%);filter:blur(${(1 - p) * 12}px);opacity:${cl(p * 1.6)}">${ch === '<' ? '&lt;' : ch}</span>`; }).join('');
}
export function pill(text, o = {}) { return `<span style="display:inline-flex;align-items:center;height:${o.h || 44}px;padding:0 ${o.px || 22}px;border-radius:999px;font:500 ${o.fs || 18}px 'Inter Tight';letter-spacing:.01em;
  background:${o.bg || 'rgba(11,11,11,.07)'};color:${o.fg || C.ink};border:1px solid ${o.bd || 'rgba(11,11,11,.08)'};white-space:nowrap">${esc(text)}</span>`; }
export const mono = (text, o = {}) => `<span style="font:${o.w || 500} ${o.fs || 17}px 'JetBrains Mono';letter-spacing:.14em;text-transform:uppercase;color:${o.c || 'inherit'}">${esc(text)}</span>`;

// ---------- editorial frame: thin nav + counter, same on every scene ----------
export function chip(text, bg, fg, o = {}) { return `<span style="display:inline-block;padding:7px 12px 6px;margin-right:6px;background:${bg};color:${fg};font:500 ${o.fs || 17}px 'Inter Tight';letter-spacing:.01em;white-space:nowrap;${o.u ? 'text-decoration:underline;' : ''}${o.bd ? 'border:1px solid ' + o.bd + ';' : ''}">${esc(text)}</span>`; }
export function frame(b, fg, o = {}) {
  if (PLAN.frame === false || b.frame === false) return '';
  const links = arr(PLAN.links || ['Crypto', 'Dubai', 'Toilet']); const n = PLAN.beats.length, i = b.i + 1;
  const tc = [C.accent, '#ff5a4e', '#1fbf4a', '#111'];
  const row1 = chip(PLAN.brand || 'Seleba', C.accent2, '#000', {u: 1}) + chip(PLAN.cta || 'EP 001', '#f2f2f2', '#000') + links.map((l, k) => chip(l, tc[k % 4], fgFor(tc[k % 4]))).join('');
  const row2 = chip('Now viewing', '#f2f2f2', '#000', {fs: 15}) + chip('▸ ' + (b.label || b.chapter || PLAN.title || 'Feed'), 'rgba(255,255,255,.92)', '#000', {fs: 15});
  const pr = (b.s + (b.e - b.s) * .5) / (PLAN.total || 1);
  return `<div style="position:absolute;left:28px;top:24px">${row1}<div style="height:6px"></div>${row2}</div>
  <div style="position:absolute;right:34px;top:30px;display:flex;align-items:center;gap:14px;font:500 15px 'JetBrains Mono';letter-spacing:.12em;color:${C.ink}">
    <span>( ${String(i).padStart(2, '0')} / ${String(n).padStart(2, '0')} )</span>
    <span style="position:relative;width:150px;height:1px;background:${C.ink}"><span style="position:absolute;left:0;top:-4px;width:1px;height:9px;background:${C.ink}"></span><span style="position:absolute;right:0;top:-4px;width:1px;height:9px;background:${C.ink}"></span><span style="position:absolute;left:${pr * 100}%;top:-5px;width:11px;height:11px;margin-left:-5px;border-radius:50%;background:${C.ink}"></span></span></div>
  <div style="position:absolute;left:34px;bottom:28px;font:500 15px 'JetBrains Mono';letter-spacing:.14em;text-transform:uppercase;color:${C.ink};opacity:.8">${esc(b.code || `SLB-${String(PLAN.ep || 5).padStart(3, '0')}-${String(i).padStart(2, '0')}`)}${b.sub2 ? ' · ' + esc(b.sub2) : ''}</div>
  <div style="position:absolute;right:34px;bottom:24px;display:flex;align-items:center;gap:12px;font:500 15px 'JetBrains Mono';letter-spacing:.12em;color:${C.ink}"><span style="opacity:.8">${esc((b.file || 'FILE_' + String(i).padStart(2, '0')).toUpperCase())}</span><span style="border:1px solid ${C.ink};border-radius:999px;padding:6px 14px;font:500 15px 'Inter Tight';letter-spacing:0">View file</span></div>`;
}

// ---------- scene loop with layers ----------
// A beat = main element + optional layers under / over it (bottom → top):
//   "under": [{scene:"liquid", palette:…}]                    — full-frame backdrop; the main element loses its own background
//   "over":  [{scene:"fisheye", rect:[x,y,w,h] | "slot:1", from:"word"}] — picture-in-picture: another element inside a window / screen
//   layer opts: rect, transparent (no background inside rect), from (word/sec when it opens), radius
// Every layer is rendered in order: its 3D, then its 2D canvas as a texture on top — so z-order is exact.
export const SCENES = {};   // name → async (scene, beat, setPost) → (T, lt, left) → html | void
let LAYERS = [], CUR = -1;
const BEATS = PLAN.beats;
const TIMING = ['i', 's', 'e', 't0', 't1', 'words'];
async function buildLayer(spec, isMain, idx) {
  const s = new THREE.Scene(); s.environment = ENV; s.background = new THREE.Color(C.paper);
  s.add(new THREE.AmbientLight(0xffffff, .55)); const dl = new THREE.DirectionalLight(0xfffaf5, 1.6); dl.position.set(2.4, 5.5, 4); s.add(dl);
  const dl2 = new THREE.DirectionalLight(0xcce0fc, .6); dl2.position.set(-3, 4, -1); s.add(dl2);
  const L = {spec, isMain, scn: s, post: null};
  L.upd = await (SCENES[spec.scene] || SCENES.host)(s, spec, p => { L.post = p; });
  if ((idx > 0 && !spec.rect) || spec.transparent) s.background = null;
  return L;
}
async function build(k) {
  for (const L of LAYERS) L.scn.traverse(o => { if (o.userData.keep) return; if (o.geometry) o.geometry.dispose(); if (o.material) arr(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); });
  const b = BEATS[k]; const tim = {}; TIMING.forEach(f => tim[f] = b[f]);
  const specs = [...arr(b.under).map(l => ({...tim, frame: false, ...l, _role: 'under'})), {...b, _role: 'main'}, ...arr(b.over).map(l => ({...tim, frame: false, ...l, _role: 'over'}))];
  LAYERS = []; for (let n = 0; n < specs.length; n++) LAYERS.push(await buildLayer(specs[n], specs[n]._role === 'main', n));
  CUR = k;
}
// transitions in the same language: a solid ink/paper panel wipes across, a soft fade, or a hard cut
function TRANS(tr, p, k, inn, color) {
  if (tr === 'glitch') { let h = ''; for (let j = 0; j < 9; j++) { const r = hash(k * 31 + j * 7.3), r2 = hash(k * 17 + j * 3.1 + (inn ? 5 : 0)); if (r2 > p * 1.25) continue;
      const y = r * 100, hh = 1.5 + hash(j * 9 + k) * 9, x = (hash(j + k * 3) - .5) * 60 * p, c = [color, C.ink, '#000', C.accent2][j % 4];
      h += `<div style="position:absolute;left:${x}%;top:${y}%;width:${60 + r2 * 80}%;height:${hh}%;background:${c};opacity:${.55 + .45 * p}"></div>`; }
    return h + `<div style="position:absolute;inset:0;background:${color};opacity:${Math.pow(p, 3) * .55};mix-blend-mode:screen"></div>`; }
  if (tr === 'fade') return `<div style="position:absolute;inset:0;background:${color};opacity:${p}"></div>`;
  if (tr === 'wipe') { const x = inn ? (1 - p) * 100 : 0, w = p * 100; return `<div style="position:absolute;top:0;bottom:0;left:${inn ? 100 - w : 0}%;width:${w}%;background:${color}"></div>`; }
  if (tr === 'rise') return `<div style="position:absolute;left:0;right:0;bottom:0;height:${p * 100}%;background:${color};border-radius:${(1 - p) * 60}px ${(1 - p) * 60}px 0 0"></div>`;
  return '';
}
const TR_CYCLE = ['glitch'];
const RT = new THREE.WebGLRenderTarget(W, H, {samples: 4}); RT.texture.colorSpace = THREE.SRGBColorSpace;
export const FX = {tm: 0, gl: 0};
const POSTS = {
  dim: `uniform sampler2D t;uniform float tm,gl,ab;varying vec2 v;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 u=v;float row=floor(u.y*36.);float r=h(vec2(row,floor(tm*24.)));u.x+=gl*step(.62,r)*(r-.81)*.35;
vec2 p=u*2.-1.;float ca=ab*(.0012+.0022*dot(p,p))+.016*gl;vec3 c=vec3(texture2D(t,u+p*ca).r,texture2D(t,u).g,texture2D(t,u-p*ca).b);
c*=.95+.05*sin(v.y*1080.*3.14159);c+=(h(v*vec2(1913.,1079.)+fract(tm*7.13))-.5)*.035;c*=1.-.32*dot(p*vec2(.75,1.),p*vec2(.75,1.))*.5;
gl_FragColor=vec4(max(c,0.),1.);}`,
  fisheye: 'uniform sampler2D t;varying vec2 v;void main(){vec2 p=v*2.-1.;float r=max(abs(p.x),abs(p.y));float e=smoothstep(.75,1.05,r);float k=.3*e;vec2 d=p/(1.+k*r*r);vec2 u=d*.5+.5;vec2 o=normalize(p+1e-5)*e*.008;gl_FragColor=vec4(texture2D(t,u+o).r,texture2D(t,u).g,texture2D(t,u-o).b,1.);}',
};
const PQ = {}; const ORTHO = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
function postPass(name) { if (!PQ[name]) { const s = new THREE.Scene(); const m = new THREE.ShaderMaterial({uniforms: {t: {value: RT.texture}}, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: POSTS[name].replace(/}$/, (name === 'dim' ? '' : '\n#include <tonemapping_fragment>') + '\n#include <colorspace_fragment>\n}')});
  m.uniforms.tm = {value: 0}; m.uniforms.gl = {value: 0}; m.uniforms.ab = {value: 1}; s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); s.userData.m = m; PQ[name] = s; }
  const u = PQ[name].userData.m.uniforms; u.tm.value = FX.tm; u.gl.value = FX.gl; u.ab.value = FX.ab ?? 1; return PQ[name]; }

const C2T = new THREE.CanvasTexture(document.getElementById('c2d')); C2T.colorSpace = THREE.SRGBColorSpace;
const C2Q = new THREE.Scene(); C2Q.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({map: C2T, transparent: true, toneMapped: false, depthTest: false})));
function resolveRect(r, main) { if (!r) return null; if (typeof r === 'string' && r.startsWith('slot:')) return (main && main._slots && main._slots[+r.slice(5)]) || null; return r; }
window.renderAt = async function (f) {
  const T = f / FPS; let k = 0; for (let i = 0; i < BEATS.length; i++) if (T >= BEATS[i].s) k = i;
  if (k !== CUR) await build(k);
  const b = BEATS[k]; const lt = T - b.s; const left = b.e - T;
  { const wo = cl(1 - left / .3), wi = cl(1 - lt / .3); FX.tm = T; FX.gl = Math.max(k < BEATS.length - 1 ? wo * wo : 0, k > 0 ? wi * wi : 0) * (b.glitch ?? 1); }
  let ovh = ''; R.autoClear = false; R.setRenderTarget(null); R.setClearColor(0x000000, 1); R.clear();
  const mainSpec = LAYERS.find(L => L.isMain).spec;
  for (const L of LAYERS) {
    let rect = resolveRect(L.spec.rect, mainSpec); if (L.spec.rect && !rect) continue;
    if (rect && L.spec.from !== undefined) { const p = eio((T - at(b, L.spec.from)) / .45); if (p <= 0) continue; rect = [rect[0], rect[1] + rect[3] * (1 - p), rect[2], rect[3] * p]; }
    PENDING = []; C2D.clearRect(0, 0, W, H); C2D.save();
    const sc = rect ? rect[3] / H : 1, ox = rect ? rect[0] + (rect[2] - W * sc) / 2 : 0, oy = rect ? rect[1] : 0;
    if (rect) { C2D.beginPath(); C2D.rect(rect[0], rect[1], rect[2], rect[3]); C2D.clip(); C2D.translate(ox, oy); C2D.scale(sc, sc); }
    if (L.isMain && b.veil) { C2D.fillStyle = col(b.veilColor || C.paper); C2D.globalAlpha = b.veil; C2D.fillRect(0, 0, W, H); C2D.globalAlpha = 1; }
    CAM.aspect = rect ? rect[2] / rect[3] : W / H; CAM.updateProjectionMatrix();
    const html = await L.upd(T, lt, left); C2D.restore();
    await Promise.all(PENDING);
    if (typeof html === 'string' && (L.isMain || rect)) ovh += rect ? `<div style="position:absolute;left:${rect[0]}px;top:${rect[1]}px;width:${rect[2]}px;height:${rect[3]}px;overflow:hidden"><div style="position:absolute;left:${ox - rect[0]}px;top:0;width:${W}px;height:${H}px;transform:scale(${sc});transform-origin:0 0">${html}</div></div>` : html;
    const bgClear = () => { const bg = L.scn.background; if (bg && bg.isColor) { R.setClearColor(bg, 1); R.clear(true, true, false); } else R.clearDepth(); };
    const toRect = () => { if (rect) { const gy = H - rect[1] - rect[3]; R.setViewport(rect[0], gy, rect[2], rect[3]); R.setScissor(rect[0], gy, rect[2], rect[3]); R.setScissorTest(true); } };
    if (L.post) { R.setRenderTarget(RT); R.setViewport(0, 0, W, H); R.setScissorTest(false); if (L.scn.background && L.scn.background.isColor) { R.setClearColor(L.scn.background, 1); } else R.setClearColor(0, 0); R.clear();
      R.render(L.scn, CAM); R.setRenderTarget(null); toRect(); R.clearDepth(); R.render(postPass(L.post.name), ORTHO); }
    else { toRect(); bgClear(); R.render(L.scn, CAM); }
    C2T.needsUpdate = true; R.setViewport(0, 0, W, H); R.setScissorTest(false); R.clearDepth(); R.render(C2Q, ORTHO);
  }
  CAM.aspect = W / H; CAM.updateProjectionMatrix();
  const pick = j => BEATS[j].tr || TR_CYCLE[j % TR_CYCLE.length];
  const tc = j => col(BEATS[j].trColor || (j % 2 ? C.accent2 : C.accent));
  const wOut = cl(1 - left / .2), wIn = cl(1 - lt / .2);
  if (wOut > 0 && k < BEATS.length - 1 && pick(k) !== 'cut') ovh += TRANS(pick(k), eio(wOut), k, false, tc(k));
  if (wIn > 0 && k > 0 && pick(k - 1) !== 'cut') ovh += TRANS(pick(k - 1), 1 - eio(wIn), k, true, tc(k - 1));
  OV.innerHTML = ovh;
  return 1;
};
window.loadAll = async () => { await loadFonts(); await import('./scenes.js'); window.ready = true; };
