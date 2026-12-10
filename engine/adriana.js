/*  ADRIANA engine — talking 3D character core (three.js r160)
 *
 *  One class, two ways to drive it:
 *   • live:      adr.update(dt) every frame; control with play / face / emote / say / perform / lookAt
 *   • stateless: adr.applyPose(P) — the whole pose from one plain object (used by the MP4 renderer,
 *                so a frame always looks the same no matter in which order frames are rendered)
 *
 *  import { Adriana } from './engine/adriana.js'
 *  const adr = await Adriana.load({ glb: 'assets/adriana.glb', body: 'assets/body.json', face: 'assets/face.json' })
 *  scene.add(adr.root); adr.lookAt(camera.position); adr.say('Привет!')
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export const VERSION = '1.0.0';
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ss = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const b64u8 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const _q = Q(), _q2 = Q(), _q3 = Q();

/* ---------- smooth value noise for micro-motion ---------- */
export function noise1(t, seed) { const i = Math.floor(t), f = t - i, h = n => { const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return x - Math.floor(x); }; return lerp(h(i), h(i + 1), ss(f)) * 2 - 1; }

/* ---------- packs ---------- */
export function decodeBody(pack) {
  const clips = {}, B = pack.bones.length;
  for (const k in pack.clips) {
    const c = pack.clips[k], u = b64u8(c.q), i16 = new Int16Array(u.buffer), q = new Float32Array(i16.length);
    for (let i = 0; i < q.length; i++) q[i] = i16[i] / 32767;
    for (let i = 0; i < q.length; i += 4) { const l = Math.hypot(q[i], q[i + 1], q[i + 2], q[i + 3]) || 1; q[i] /= l; q[i + 1] /= l; q[i + 2] /= l; q[i + 3] /= l; }
    clips[k] = { n: c.n, dur: c.dur, q, hips: Float32Array.from(c.hips), root: Float32Array.from(c.root), B };
  }
  return clips;
}
export function decodeFace(pack) {
  const clips = {}, K = pack.names.length + 1;
  for (const k in pack.clips) {
    const c = pack.clips[k], w = b64u8(c.w), mo = new Int16Array(b64u8(c.mo).buffer);
    clips[k] = { label: c.label, n: c.n, fps: c.fps, dur: (c.n - 1) / c.fps, w, mo, K };
  }
  return clips;
}

/* ---------- catalog: human names for moves / faces / emotions ---------- */
export const MOVES = {
  idle: 'Standing_Idle_03', thankful: 'Thankful', think: 'Thoughtful_Head_Shake', salute: 'Salute', dance: 'Dancing',
  hiphop: 'Hip_Hop_Dancing', magic: 'Standing_2H_Magic_Attack_01', jog: 'Jogging', guard: 'Defender', step: 'Jog_Forward',
  jab: 'Jab_Cross_2', kick: 'Mma_Kick_2', scissor: 'Scissor_Kick_3', superhit: 'Baseball_Hit', swing: 'Standing_Melee_Attack_Horizontal',
  chop: 'Standing_Melee_Attack_Downward', slash: 'Stable_Sword_Inward_Slash', combo: 'Standing_Torch_Melee_Attack_01',
  stab: 'Standing_Torch_Melee_Attack_Stab', block: 'Center_Block_2', hit: 'Kidney_Hit', sidehit: 'Big_Side_Hit',
  bighit: 'Big_Kidney_Hit', uppercut: 'Receiving_An_Uppercut_2', trip: 'Soccer_Trip', ko: 'Dying', ko2: 'Dying_2',
};
export const LOOP_MOVES = new Set(['Standing_Idle_03', 'Dancing', 'Hip_Hop_Dancing', 'Jogging', 'Defender']);
export const MOVE_LABELS = {
  idle: 'стоит', thankful: 'благодарит', think: 'задумалась', salute: 'салют', dance: 'танец', hiphop: 'хип-хоп', magic: 'магия',
  jog: 'бег на месте', guard: 'стойка', jab: 'двоечка', kick: 'хай-кик', scissor: 'ножницы', superhit: 'супер-удар', swing: 'размах',
  chop: 'сверху', slash: 'слэш', combo: 'серия', stab: 'тычок', block: 'блок', hit: 'получила', sidehit: 'в бок', bighit: 'сильно в бок',
  uppercut: 'апперкот', trip: 'подсечка', ko: 'нокаут', ko2: 'нокаут 2', step: 'шаг',
};
export const EMO_LABELS = {
  smile: 'улыбка', grin: 'оскал', smirk: 'ухмылка', laugh: 'смех', wink: 'подмигнуть', 'wink-r': 'подмигнуть правым', kiss: 'поцелуй',
  flirt: 'флирт', surprise: 'удивление', shock: 'шок', skeptic: 'скепсис', frown: 'хмурая', angry: 'злая', sad: 'грусть', fear: 'страх',
  disgust: 'фу', pout: 'обиделась', eyeroll: 'закатить глаза', squint: 'прищур', brows: 'брови', blink: 'моргнуть', nod: 'кивок', neutral: 'нейтрально',
};
export const EMO_ALIASES = {
  'ухмылка': 'smirk', 'улыбка': 'smile', 'оскал': 'grin', 'смех': 'laugh', 'подмиг': 'wink', 'брови': 'brows', 'удивление': 'surprise', 'шок': 'shock',
  'скепсис': 'skeptic', 'хмурая': 'frown', 'злая': 'angry', 'грусть': 'sad', 'страх': 'fear', 'фу': 'disgust', 'обида': 'pout', 'глаза': 'eyeroll',
  'прищур': 'squint', 'поцелуй': 'kiss', 'флирт': 'flirt', 'кивок': 'nod', surprised: 'surprise', happy: 'smile', mad: 'angry', scared: 'fear',
};
export function resolveMove(name, clips) {
  if (!name) return null; if (clips[name]) return name; const k = String(name).toLowerCase();
  if (MOVES[k] && clips[MOVES[k]]) return MOVES[k];
  const hit = Object.keys(clips).find(c => c.toLowerCase() === k || c.toLowerCase().replace(/_/g, '') === k.replace(/[_\s-]/g, ''));
  return hit || null;
}

/* ---------- text → visemes (ru / uk / en / de / es / fr / it / pl) ---------- */
export const VIS = {
  A: { jaw: .95, V_Open: .75 }, E: { jaw: .55, V_Wide: .5, V_Open: .3 }, I: { jaw: .3, V_Wide: .85 },
  O: { jaw: .6, V_Tight_O: .85, V_Open: .15 }, U: { jaw: .3, V_Tight_O: .65, V_Tight: .6 },
  M: { jaw: 0, V_Explosive: 1 }, F: { jaw: .12, V_Dental_Lip: 1 }, SH: { jaw: .2, V_Affricate: .95, V_Tight: .25 },
  S: { jaw: .15, V_Wide: .45, V_Affricate: .35 }, T: { jaw: .25, V_Lip_Open: .65 }, K: { jaw: .4, V_Lip_Open: .45, V_Open: .2 },
  L: { jaw: .3, V_Lip_Open: .5, V_Open: .15 }, R: { jaw: .3, V_Lip_Open: .55 }, _: { jaw: 0 },
};
const CH = {}; const put = (s, v) => { for (const c of s) CH[c] = v; };
put('аaяàáâą', 'A'); put('еэeéèêäёę', 'E'); put('иыiyíїі', 'I'); put('оoóôö', 'O'); put('уюuúüùw', 'U');
put('мбпmbp', 'M'); put('фвfv', 'F'); put('шщжчjßśźż', 'SH'); put('сзцsczxç', 'S'); put('тднtdnñ', 'T'); put('кгхkgqh', 'K'); put('лlł', 'L'); put('рr', 'R');
export function textToVisemes(text, rate = 1) {
  const out = []; const t = text.toLowerCase().replace(/\+/g, ''); let i = 0;
  const vow = 'аяеэиыоуюёaeiouyäöüяюєіїąę';
  while (i < t.length) {
    const c = t[i]; let key = CH[c], d;
    if (/[.!?…]/.test(c)) { out.push({ k: '_', d: .42, ci: i }); i++; continue; }
    if (/[,;:—–-]/.test(c)) { out.push({ k: '_', d: .22, ci: i }); i++; continue; }
    if (/\s/.test(c)) { if (out.length && out[out.length - 1].k !== '_') out.push({ k: '_', d: .05, ci: i }); i++; continue; }
    if (!key) { i++; continue; }
    if ((c === 's' || c === 'c') && t[i + 1] === 'h') { key = 'SH'; i++; }
    d = vow.includes(c) ? .095 : .062;
    if (c === 'я' || c === 'ю' || c === 'е' || c === 'ё') out.push({ k: 'I', d: .03, ci: i });
    out.push({ k: key, d, ci: i }); i++;
  }
  let T = 0; for (const s of out) { s.d /= rate; s.t = T; T += s.d; }
  return { seq: out, dur: T };
}
export function visAt(seq, t) {
  const o = { jaw: 0 }; if (!seq.length) return o;
  let lo = 0, hi = seq.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (seq[m].t <= t) lo = m; else hi = m - 1; }
  const s = seq[lo], f = clamp((t - s.t) / s.d, 0, 1), nx = seq[lo + 1];
  if (t > s.t + s.d + .05) return o;
  const add = (k, w) => { const v = VIS[k]; for (const n in v) o[n] = (o[n] || 0) + v[n] * w; };
  const w2 = nx ? ss((f - .55) / .45) * .6 : 0; add(s.k, 1 - w2); if (nx) add(nx.k, w2);
  return o;
}

/* ---------- audio → lipsync channels (spectral bands, same as the MP4 renderer) ---------- */
function bandsToVis(rms, lo, mi, hi, st) {
  const lvl = clamp((rms - Math.max(st.floor, st.peak * .05)) / Math.max(1e-6, st.peak * .8 - st.floor), 0, 1);
  const tot = lo + mi + hi + 1e-6;
  const rnd = clamp((lo / tot - .5) * 3.2, 0, 1) * Math.min(1, lvl * 2), spr = clamp((mi / tot - .28) * 2.6, 0, 1) * Math.min(1, lvl * 2.5), sib = clamp((hi / tot - .16) * 3.5, 0, 1) * Math.min(1, rms / st.peak * 3);
  return { jaw: lvl * .95, V_Open: lvl * .6, V_Tight_O: rnd * .85 * Math.min(1, lvl * 2 + .25), V_Tight: rnd * .45, V_Wide: spr * .85, V_Affricate: sib * .55, V_Lip_Open: sib * .45 + spr * .2 + lvl * .15, lvl };
}
export function fft(re, im) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]];[im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let j = 0; j < len / 2; j++) { const ur = re[i + j], ui = im[i + j], vr = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci, vi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr; re[i + j] = ur + vr; im[i + j] = ui + vi; re[i + j + len / 2] = ur - vr; im[i + j + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
}
export function analyzeAudioBuffer(buf, fps = 60) {
  const ch = buf.getChannelData(0), sr = buf.sampleRate, N = 1024, n = Math.ceil(buf.duration * fps), raw = [];
  const re = new Float32Array(N), im = new Float32Array(N), win = new Float32Array(N); for (let i = 0; i < N; i++) win[i] = .5 - .5 * Math.cos(2 * Math.PI * i / N);
  const hz = sr / N;
  for (let f = 0; f < n; f++) {
    const c = Math.round(f / fps * sr) - N / 2; let rms = 0;
    for (let i = 0; i < N; i++) { const x = ch[c + i] || 0; re[i] = x * win[i]; im[i] = 0; rms += x * x; }
    rms = Math.sqrt(rms / N); fft(re, im);
    const band = (a, b) => { let s = 0; const k0 = Math.floor(a / hz), k1 = Math.min(N / 2, Math.floor(b / hz)); for (let k = k0; k < k1; k++) s += Math.hypot(re[k], im[k]); return s / Math.max(1, k1 - k0); };
    raw.push([rms, band(150, 900), band(900, 2600), band(3500, Math.min(9000, sr / 2 - 1))]);
  }
  const rr = raw.map(r => r[0]).filter(x => x > 1e-5).sort((a, b) => a - b);
  const peak = rr.length ? rr[Math.floor(rr.length * .95)] : 1e-3, floor = Math.max(rr.length ? rr[Math.floor(rr.length * .1)] : 0, peak * .04);
  const st = { peak, floor };
  return { fps, frames: raw.map(r => bandsToVis(r[0], r[1], r[2], r[3], st)) };
}

/* ---------- online TTS helper (Google translate voice; works in a normal browser tab, not inside sandboxed iframes) ---------- */
export function googleTTSUrl(text, lang = 'ru') { return `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(lang)}&q=${encodeURIComponent(text)}`; }
export function splitForTTS(text, max = 180) {
  const parts = text.replace(/\s+/g, ' ').match(/[^.!?…]+[.!?…]*\s*/g) || [text]; const out = [];
  for (let p of parts) { p = p.trim(); if (!p) continue; while (p.length > max) { let cut = p.lastIndexOf(',', max); if (cut < 40) cut = p.lastIndexOf(' ', max); if (cut < 20) cut = max; out.push(p.slice(0, cut + 1).trim()); p = p.slice(cut + 1).trim(); } if (p) out.push(p); }
  return out;
}

/* ---------- script tags: "[smile] Привет! [move:salute] Я Адриана. [cam:close]" ---------- */
export function parseTag(tag, ctx = {}) {
  const t = tag.trim().toLowerCase(); let m = t.match(/^(cam|fx|move|body|face|emo|look|idle|pause)\s*:\s*([\w\-а-яё.]+)(?::([\d.]+))?$/);
  if (m) { const kind = m[1] === 'body' ? 'move' : m[1]; return { kind, name: m[2], dur: m[3] ? +m[3] : null }; }
  m = t.match(/^([\w\-а-яё]+)(?::([\d.]+))?$/); if (!m) return { kind: null, name: t };
  const name = EMO_ALIASES[m[1]] || m[1], dur = m[2] ? +m[2] : null;
  if (ctx.emo && ctx.emo[name]) return { kind: 'emo', name, dur };
  if (ctx.clips && resolveMove(name, ctx.clips)) return { kind: 'move', name, dur };
  if (ctx.faces && ctx.faces[name]) return { kind: 'face', name, dur };
  if (name === 'pause') return { kind: 'pause', name, dur: dur || .5 };
  return { kind: 'fx', name, dur };
}
export function parseScript(src) {
  const opts = {}, body = [];
  for (const raw of String(src).split(/\r?\n/)) { const line = raw.trimEnd(); if (line.trim().startsWith('#')) continue; const m = line.match(/^\s*@([\w-]+)\s*[:=]\s*(.*)$/); if (m) { opts[m[1].toLowerCase().replace(/-/g, '_')] = m[2].trim(); continue; } body.push(line); }
  const sentences = [];
  for (const p of body.join('\n').split(/\n\s*\n/)) {
    const txt = p.replace(/\s*\n\s*/g, ' ').trim(); if (!txt) continue;
    const parts = txt.match(/.+?(?:[.!?…]+(?=\s|$|\[)|$)/g) || [txt]; let carry = '';
    for (const x0 of parts) { const x = x0.trim(); if (!x) continue; if (!x.replace(/\[[^\]]+\]/g, '').trim()) { carry += ' ' + x; continue; } sentences.push((carry + ' ' + x).trim()); carry = ''; }
    if (carry && sentences.length) sentences[sentences.length - 1] += carry;
  }
  return { opts, sentences: sentences.map(s => { const toks = []; let pend = []; for (const m of s.matchAll(/\[[^\]]+\]|[^\s\[]+/g)) { const tk = m[0]; if (tk.startsWith('[')) pend.push(tk.slice(1, -1)); else { toks.push({ w: tk, tags: pend }); pend = []; } } if (pend.length) toks.push({ w: '', tags: pend }); return { tokens: toks, text: toks.map(t => t.w).filter(Boolean).join(' ').replace(/\+/g, '') }; }) };
}

/* =================================================================== */
export class Adriana {
  static async load({ glb, body, face, height = 1.7, onProgress } = {}) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const getJSON = async x => typeof x === 'string' ? await (await fetch(x)).json() : x;
    const [gltf, bodyPack, facePack] = await Promise.all([
      typeof glb === 'string' ? loader.loadAsync(glb, onProgress) : new Promise((res, rej) => loader.parse(glb, '', res, rej)),
      getJSON(body), getJSON(face)]);
    return new Adriana(gltf, bodyPack, facePack, height);
  }

  constructor(gltf, bodyPack, facePack, height) {
    this.gltf = gltf; this.body = bodyPack; this.facePack = facePack;
    this.root = new THREE.Group(); this.root.name = 'Adriana';
    this.model = gltf.scene; this.root.add(this.model);
    const s = height / bodyPack.height; this.scale = s;
    this.model.scale.setScalar(s); this.model.rotation.y = -(bodyPack.yaw || 0); this.model.position.y = -bodyPack.floor * s;
    this.height = height; this.hipH = bodyPack.hipH * s;
    this.meshes = []; this.morphMeshes = [];
    this.model.traverse(o => {
      if (!o.isMesh) return; o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; this.meshes.push(o);
      const m = o.material, n = m.name || '';
      if (/Cornea/.test(n)) { m.transparent = true; m.opacity = .1; m.roughness = .03; m.metalness = 0; m.depthWrite = false; m.map = null; m.color.set(0xffffff); o.renderOrder = 3; o.castShadow = false; }
      else if (/Tearline/.test(n)) { m.transparent = true; m.opacity = .15; m.depthWrite = false; o.renderOrder = 4; o.castShadow = false; }
      else if (/Occlusion/.test(n)) { o.visible = false; }
      else if (/Std_Eye_/.test(n)) { m.transparent = false; m.depthWrite = true; m.roughness = .25; }
      else if (/Eyelash|Lash_/.test(n)) { m.transparent = true; m.alphaTest = .08; m.depthWrite = false; m.side = THREE.DoubleSide; o.renderOrder = 5; o.castShadow = false; }
      else if (/Hair_Trans/.test(n)) { m.transparent = false; m.alphaTest = .5; m.alphaToCoverage = true; m.depthWrite = true; m.side = THREE.DoubleSide; m.metalness = 0; m.roughness = .6; }
      else if (/Scalp/.test(n)) { o.visible = false; }
      else if (/Skin/.test(n)) { m.roughness = .52; }
      if (o.morphTargetDictionary) this.morphMeshes.push(o);
    });
    // morph names
    this.names = facePack.names; this.NM = this.names.length; this.nameIdx = Object.fromEntries(this.names.map((n, i) => [n, i]));
    this.short = {}; this.names.forEach((n, i) => { this.short[n] = i; const s2 = n.replace(/^cc\d+_?/, ''); if (s2) this.short[s2] = i; this.short[n.slice(0, 5)] = i; });
    this.mouthIdx = this.names.map((n, i) => { const id = +n.slice(2, 5); return (id <= 7 || id >= 69) ? i : -1; }).filter(i => i >= 0);
    this.mmap = this.morphMeshes.map(m => this.names.map(n => m.morphTargetDictionary[n] ?? -1));
    this.W = new Float32Array(this.NM);
    // bones
    const byName = {}; this.model.traverse(o => { if (o.isBone && !byName[o.name]) byName[o.name] = o; });
    this.bones = bodyPack.bones.map(b => byName[b.name] || null);
    const role = r => { const i = bodyPack.bones.findIndex(b => b.role === r); return i >= 0 ? this.bones[i] : null; };
    this.hips = role('Hips'); this.headB = role('Head'); this.neckB = role('Neck'); this.chestB = role('Spine2'); this.spine1 = role('Spine1');
    const find = re => { let r = null; this.model.traverse(o => { if (!r && o.isBone && re.test(o.name)) r = o; }); return r; };
    this.jaw = find(/JawRoot/); this.eyeL = find(/_L_Eye/); this.eyeR = find(/_R_Eye/); this.neck2 = find(/NeckTwist02/);
    this.extra = [this.jaw, this.eyeL, this.eyeR, this.neck2].filter(Boolean);
    this.model.updateMatrixWorld(true);
    this.restQ = new Map(); this.model.traverse(o => { if (o.isBone) this.restQ.set(o, o.quaternion.clone()); });
    { const hp = this.hips.getWorldPosition(V()); this.model.position.x -= hp.x; this.model.position.z -= hp.z; this.model.updateMatrixWorld(true); }
    // face basis in head-local space
    const hq = this.headB.getWorldQuaternion(Q()).invert();
    const pL = this.eyeL.getWorldPosition(V()), pR = this.eyeR.getWorldPosition(V());
    const ex = pL.clone().sub(pR).normalize(), up = V().set(0, 1, 0); up.addScaledVector(ex, -up.dot(ex)).normalize();
    const fw = V().crossVectors(ex, up).normalize();
    this.basisL = { ex: ex.applyQuaternion(hq), up: up.applyQuaternion(hq), fw: fw.applyQuaternion(hq) };
    this.eyeMid = this.headB.worldToLocal(pL.clone().add(pR).multiplyScalar(.5));
    // packs
    this.bodyClips = decodeBody(bodyPack); this.faceClips = decodeFace(facePack); this.emoDefs = facePack.emo; this.arkitMap = facePack.arkit || {};
    this._B = this.bones.length; this._acc = new Float32Array(this._B * 4); this._tmp = new Float32Array(this._B * 4); this._accH = new Float32Array(3); this._tmpH = new Float32Array(3);
    this._fw = new Float32Array(this.NM + 1); this._fm = new Float32Array(10); this._mo = new Float32Array(10);
    // live state
    this.t = 0; this.idleClip = this.bodyClips.Standing_Idle_03 ? 'Standing_Idle_03' : Object.keys(this.bodyClips)[0];
    this.events = new EventTarget(); this.action = null; this._prev = null; this._blend = 1; this._blendDur = .3;
    this.faceLayers = []; this.emotions = []; this.manual = {}; this.arkit = {};
    this._lipsS = {}; this.speaking = 0;
    this.look = { target: null, yaw: 0, pitch: 0, eyeYaw: 0, eyePitch: 0 }; this.lookWeight = 1;
    this.autoBlink = true; this._blinkT = 2; this._blinkPh = -1; this.micro = 1; this.saccades = true; this._sac = { t: 0, y: 0, p: 0 };
    this.rootMotion = false; this._speech = null; this._gen = 0;
    this.play(this.idleClip, { loop: true, fade: 0 });
  }

  /* ---------------- catalog ---------------- */
  get moves() { return Object.keys(this.bodyClips); }
  get faceAnims() { return Object.fromEntries(Object.entries(this.faceClips).map(([k, v]) => [k, v.label])); }
  get emotionList() { return Object.keys(this.emoDefs); }
  get morphs() { return this.names.slice(); }
  tagContext() { return { emo: this.emoDefs, clips: this.bodyClips, faces: this.faceClips }; }
  /* ======================= LOOK UPGRADE ======================= */
  /** better materials (skin sheen + soft scatter, soft hair edges), relaxed fingers, breast bones for jiggle.
   *  opts: { envMap, envIntensity=.35, fingers=true } — call once after load. */
  enhance({ envMap = null, envIntensity = .35, fingers = true, materials = true } = {}) {
    if (this._enh) return this; this._enh = true;
    const hairs = [];
    if (materials) this.model.traverse(o => {
      if (!o.isMesh) return; const m = o.material, n = m.name || '';
      if (envMap) { m.envMap = envMap; m.envMapIntensity = envIntensity; }
      if (/Skin/.test(n)) {
        const P = new THREE.MeshPhysicalMaterial({ name: n, map: m.map, normalMap: m.normalMap, normalScale: m.normalScale, aoMap: m.aoMap,
          roughness: .5, metalness: 0, sheen: .45, sheenRoughness: .55, sheenColor: new THREE.Color(0xff8f80),
          clearcoat: .05, clearcoatRoughness: .4, specularIntensity: .55, envMap, envMapIntensity: envIntensity * .8 });
        // cheap subsurface: light wraps around the terminator and the shadow side keeps a warm red tint
        P.onBeforeCompile = sh => {
          sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>',
            `#include <lights_fragment_end>
             { float lum = dot(reflectedLight.directDiffuse, vec3(.299,.587,.114));
               reflectedLight.directDiffuse += diffuseColor.rgb * vec3(.20,.06,.04) * (1. - smoothstep(0., .6, lum)) * .9; }`);
        };
        o.material = P; m.dispose?.();
      } else if (/Hair_Trans/.test(n)) {
        m.roughness = .72; m.color.multiplyScalar(.88); m.envMapIntensity = envIntensity * .5; hairs.push(o);
      } else if (/Std_Eye_/.test(n)) { m.envMapIntensity = envIntensity * 1.6; }
    });
    // soft hair fringe: a second, blended pass over the alpha-tested hair
    for (const o of hairs) {
      const m2 = o.material.clone(); m2.alphaTest = .02; m2.alphaToCoverage = false; m2.transparent = true; m2.depthWrite = false; m2.opacity = .85;
      const f = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, m2) : new THREE.Mesh(o.geometry, m2);
      if (o.isSkinnedMesh) f.bind(o.skeleton, o.bindMatrix);
      f.position.copy(o.position); f.quaternion.copy(o.quaternion); f.scale.copy(o.scale);
      f.frustumCulled = false; f.castShadow = false; f.renderOrder = 6; o.parent.add(f);
    }
    // bones the clips never drive
    const find = re => { let b = null; this.model.traverse(o => { if (!b && o.isBone && re.test(o.name)) b = o; }); return b; };
    this.xtra = { fingers: [], breasts: [find(/L_Breast/), find(/R_Breast/)].filter(Boolean) };
    if (fingers) for (const side of ['L', 'R']) {
      const hand = find(new RegExp(side + '_Hand_')), i1 = find(new RegExp(side + '_Index1')), p1 = find(new RegExp(side + '_Pinky1'));
      if (!hand || !i1 || !p1) continue;
      const curl = { Index: .22, Mid: .3, Ring: .36, Pinky: .42, Thumb: .12 };
      for (const f in curl) for (let j = 1; j <= 3; j++) {
        const b = find(new RegExp(side + '_' + f + j + '_')); if (b) this.xtra.fingers.push({ b, side, j, k: curl[f] * (j === 1 ? 1 : .85), thumb: f === 'Thumb', hand, i1, p1 });
      }
    }
    for (const e of [...this.xtra.fingers.map(f => f.b), ...this.xtra.breasts]) e.userData.rest = e.quaternion.clone();
    this.chestRest = this.chestB.getWorldQuaternion(Q());
    return this;
  }
  /** world point between the breasts (for the jiggle spring) */
  breastPoint(target = V()) { const B = this.xtra?.breasts || []; target.set(0, 0, 0); if (!B.length) return this.chestB.getWorldPosition(target); for (const b of B) target.add(b.getWorldPosition(V())); return target.multiplyScalar(1 / B.length); }
  /** after poseBody: relaxed finger curl + breast offset (world vector, metres, from a spring) */
  poseExtras({ fingers = 1, jiggle = null } = {}) {
    const X = this.xtra; if (!X) return this;
    for (const e of [...X.fingers.map(f => f.b), ...X.breasts]) e.quaternion.copy(e.userData.rest);
    this.model.updateMatrixWorld(true);
    if (fingers) for (const f of X.fingers) {
      const hp = f.b.parent.getWorldPosition(V()), dir = f.b.getWorldPosition(V()).sub(hp).normalize();
      const across = f.i1.getWorldPosition(V()).sub(f.p1.getWorldPosition(V())).normalize();
      let n = V().crossVectors(dir, across).normalize(); if (f.side === 'L') n.negate();   // palm normal
      const axis = V().crossVectors(dir, n).normalize();
      this._rotWorld(f.b, f.thumb ? across.clone().negate() : axis, f.k * fingers * (f.thumb ? .6 : 1));
    }
    if (jiggle && X.breasts.length) {
      const dq = this.chestB.getWorldQuaternion(Q()).multiply(this.chestRest.clone().invert());
      const fw = new THREE.Vector3(0, 0, 1).applyQuaternion(dq), j = jiggle.clone().addScaledVector(fw, -jiggle.dot(fw));
      const len = j.length(); if (len > 1e-5) { const axis = V().crossVectors(fw, j).normalize(), ang = clamp(len / .09, 0, .32);
        for (const b of X.breasts) this._rotWorld(b, axis, ang); }
    }
    this.model.updateMatrixWorld(true);
    return this;
  }

  headPosition(target = V()) { return this.headB.localToWorld(target.copy(this.eyeMid)); }

  /* ======================= STATELESS CORE ======================= */
  _sampleBody(name, t, loop, oq, oh) {
    const c = this.bodyClips[name]; let tt = loop ? ((t % c.dur) + c.dur) % c.dur : clamp(t, 0, c.dur);
    const x = tt / c.dur * (c.n - 1), i = Math.floor(x), j = Math.min(c.n - 1, i + 1), f = x - i, B = c.B;
    for (let b = 0; b < B; b++) { const a = (i * B + b) * 4, d = (j * B + b) * 4; const s = (c.q[a] * c.q[d] + c.q[a + 1] * c.q[d + 1] + c.q[a + 2] * c.q[d + 2] + c.q[a + 3] * c.q[d + 3]) < 0 ? -1 : 1; for (let k = 0; k < 4; k++) oq[b * 4 + k] = c.q[a + k] * (1 - f) + c.q[d + k] * s * f; }
    for (let k = 0; k < 3; k++) oh[k] = c.hips[i * 3 + k] * (1 - f) + c.hips[j * 3 + k] * f;
  }
  /** body = [{name, t, w=1, loop}] — blends layers in order (later ones on top by weight) */
  poseBody(body) {
    const list = (Array.isArray(body) ? body : [body]).filter(l => l && this.bodyClips[l.name] && (l.w ?? 1) > 0);
    if (!list.length) return;
    let wsum = 0;
    for (const L of list) {
      const w = L.w ?? 1, loop = L.loop ?? LOOP_MOVES.has(L.name);
      this._sampleBody(L.name, L.t, loop, this._tmp, this._tmpH);
      if (!wsum) { this._acc.set(this._tmp); this._accH.set(this._tmpH); wsum = w; continue; }
      const k = w / (wsum + w); wsum += w;
      for (let b = 0; b < this._B; b++) { let d = 0; for (let q = 0; q < 4; q++) d += this._acc[b * 4 + q] * this._tmp[b * 4 + q]; const s = d < 0 ? -1 : 1; for (let q = 0; q < 4; q++) this._acc[b * 4 + q] = this._acc[b * 4 + q] * (1 - k) + this._tmp[b * 4 + q] * s * k; }
      for (let q = 0; q < 3; q++) this._accH[q] = this._accH[q] * (1 - k) + this._tmpH[q] * k;
    }
    for (let b = 0; b < this._B; b++) { const bn = this.bones[b]; if (!bn) continue; const i = b * 4; bn.quaternion.set(this._acc[i], this._acc[i + 1], this._acc[i + 2], this._acc[i + 3]).normalize(); }
    this.hips.position.set(this._accH[0], this._accH[1], this._accH[2]);
    for (const b of this.extra) b.quaternion.copy(this.restQ.get(b));
    this.model.updateMatrixWorld(true);
  }
  _faceFrame(c, t, outW, outMo) {
    const x = clamp(t * c.fps, 0, c.n - 1), i = Math.floor(x), j = Math.min(c.n - 1, i + 1), f = x - i, K = c.K;
    for (let k = 0; k < K; k++) outW[k] = (c.w[i * K + k] * (1 - f) + c.w[j * K + k] * f) / 255;
    for (let k = 0; k < 10; k++) outMo[k] = (c.mo[i * 10 + k] * (1 - f) + c.mo[j * 10 + k] * f) / 10000;
  }
  _rotWorld(bone, axisW, ang) { if (!bone || !ang) return; bone.parent.getWorldQuaternion(_q2); const bw = bone.getWorldQuaternion(_q3); _q.setFromAxisAngle(axisW, ang); bw.premultiply(_q); bone.quaternion.copy(_q2.invert().multiply(bw)); bone.updateMatrixWorld(true); }
  _basisW() { const hq = this.headB.getWorldQuaternion(Q()); return { ex: this.basisL.ex.clone().applyQuaternion(hq), up: this.basisL.up.clone().applyQuaternion(hq), fw: this.basisL.fw.clone().applyQuaternion(hq) }; }
  /** yaw/pitch (rad) from the head to a world point, measured in the current head frame */
  lookAngles(target) { const hp = this.headPosition(V()); const d = target.clone().sub(hp).normalize(); const B = this._basisW(); return [Math.atan2(d.dot(B.ex), d.dot(B.fw)), Math.asin(clamp(-d.dot(B.up), -1, 1))]; }

  /**
   * Face + head + eyes from one object (call after poseBody). Every field is optional:
   *  face:[{name,t,k,head}]  emo:[{name,k,t}]  m:{morphName:w}  lips:{jaw,V_Open,…}  sp:0..1 speaking
   *  blink:0..1  look:{yaw,pitch,eyeYaw,eyePitch} | lookAt:Vector3 (+lookHead 0..1, lookMax [yaw,pitch])  head:[pitch,yaw,roll]  jaw  tilt  lean  eyeroll
   *  sac:[yaw,pitch] (eye saccade)  arkit:{blendshape:w}  manual:{index:w}
   */
  poseFace(P = {}) {
    const W = this.W, NM = this.NM, fw = this._fw, fm = this._fm, mo = this._mo; W.fill(0); mo.fill(0);
    let jaw = P.jaw || 0, tilt = P.tilt || 0, lean = P.lean || 0, eyeroll = P.eyeroll || 0, nodA = P.nod || 0;
    for (const L of P.face || []) {
      const c = this.faceClips[L.name]; if (!c) continue; const k = L.k ?? 1, hk = L.head ?? k;
      this._faceFrame(c, L.loop ? (L.t % c.dur) : Math.min(L.t, c.dur), fw, fm);
      for (let i = 0; i < NM; i++) W[i] += fw[i] * k; jaw += fw[NM] * 1.6 * k; for (let i = 0; i < 10; i++) mo[i] += fm[i] * hk;
    }
    for (const E of P.emo || []) {
      const d = this.emoDefs[E.name]; if (!d) continue; const k = E.k ?? 1;
      for (const n in d.m) { const i = this.nameIdx[n]; if (i !== undefined) W[i] += d.m[n] * k; }
      jaw += (d.jaw || 0) * 1.3 * k; tilt += (d.tilt || 0) * k; lean += (d.lean || 0) * k; eyeroll += (d.eyeroll || 0) * k;
      if (d.nod) nodA += Math.sin((E.t || 0) * d.nod * 2.2) * .05 * k * Math.max(0, 1 - (E.t || 0) / 1.6);
    }
    for (const n in P.m || {}) { const i = this.short[n] ?? this.nameIdx[n]; if (i !== undefined) W[i] += P.m[n]; }
    for (const n in P.arkit || {}) { const v = P.arkit[n], m = this.arkitMap[n]; if (!m || !v) continue; for (const k in m) { if (k === 'jaw') jaw += m[k] * v; else { const i = this.nameIdx[k]; if (i !== undefined) W[i] += m[k] * v; } } }
    const sp = P.sp || 0, lips = P.lips;
    if (sp > .01 || lips) {
      const mute = Math.min(1, sp); for (const i of this.mouthIdx) W[i] *= 1 - mute; jaw *= 1 - mute;
      if (lips) { for (const k in lips) { if (k === 'jaw' || k === 'lvl') continue; const i = this.short[k]; if (i !== undefined) W[i] += lips[k] * 1.05; } jaw += (lips.jaw || 0) * 1.05; }
    }
    for (const i in P.manual || {}) W[i] = P.manual[i];
    if (P.blink) { const iL = this.short.Eye_Blink_L, iR = this.short.Eye_Blink_R; W[iL] = Math.max(W[iL], P.blink); W[iR] = Math.max(W[iR], P.blink); }
    // chest from face clip
    const B = this._basisW();
    if (this.chestB) { this._rotWorld(this.chestB, B.ex, mo[3] * .8); this._rotWorld(this.chestB, B.up, mo[4] * .8); this._rotWorld(this.chestB, B.fw, mo[5] * .8); }
    // look
    let L = P.look || { yaw: 0, pitch: 0, eyeYaw: 0, eyePitch: 0 };
    if (P.lookAt) { const [ly, lp] = this.lookAngles(P.lookAt), lw = P.lookWeight ?? 1, lh = P.lookHead ?? .55, mx = P.lookMax || [.7, .4], y = clamp(ly, -mx[0], mx[0]) * lh * lw, p = clamp(lp, -mx[1], mx[1]) * lh * .9 * lw; L = { yaw: y, pitch: p, eyeYaw: clamp(ly - y, -.4, .4), eyePitch: clamp(lp - p, -.3, .3) }; }
    const H = P.head || [0, 0, 0];
    const hpitch = mo[0] + lean + nodA + L.pitch + H[0], hyaw = mo[1] + L.yaw + H[1], hroll = mo[2] + tilt + H[2];
    for (const [bone, k] of [[this.neckB, .35], [this.neck2, .15], [this.headB, .5]]) { if (!bone) continue; const Bw = this._basisW(); this._rotWorld(bone, Bw.ex, hpitch * k); this._rotWorld(bone, Bw.up, hyaw * k); this._rotWorld(bone, Bw.fw, hroll * k); }
    const Be = this._basisW(), sac = P.sac || [0, 0];
    for (const [e, off] of [[this.eyeL, 6], [this.eyeR, 8]]) { if (!e) continue; this._rotWorld(e, Be.up, mo[off + 1] + L.eyeYaw + sac[0]); this._rotWorld(e, Be.ex, mo[off] + L.eyePitch + sac[1] - eyeroll * .38); }
    if (this.jaw) this.jaw.rotateZ(clamp(jaw, 0, 1.7) * .2);
    for (let mi = 0; mi < this.morphMeshes.length; mi++) { const inf = this.morphMeshes[mi].morphTargetInfluences, map = this.mmap[mi]; for (let i = 0; i < NM; i++) { const j = map[i]; if (j >= 0) inf[j] = clamp(W[i], 0, 1.1); } }
    this.model.updateMatrixWorld(true);
    return this;
  }
  applyPose(P = {}) { if (P.body) this.poseBody(P.body); return this.poseFace(P); }

  /* ======================= LIVE CONTROL ======================= */
  play(name, { loop = null, fade = .3, speed = 1, then = null, root = false, hold = false } = {}) {
    const nm = resolveMove(name, this.bodyClips); if (!nm) { console.warn('[adriana] no move', name); return this; }
    const c = this.bodyClips[nm]; loop = loop ?? LOOP_MOVES.has(nm);
    if (this.action) this._prev = { ...this.action }; this._blend = fade > 0 && this.action ? 0 : 1; this._blendDur = fade || .001;
    this.action = { name: nm, t: nm === this.idleClip && this._idleT != null ? this._idleT : 0, loop, speed, then: then ?? (loop ? null : this.idleClip), root, hold, dur: c.dur, r0: null };
    this.events.dispatchEvent(new CustomEvent('move', { detail: nm }));
    return this;
  }
  idle(name) { const nm = resolveMove(name, this.bodyClips); if (nm) this.idleClip = nm; return this.play(this.idleClip, { loop: true }); }
  _rootAt(name, t) { const c = this.bodyClips[name], x = clamp(t, 0, c.dur) / c.dur * (c.n - 1), i = Math.floor(x), j = Math.min(c.n - 1, i + 1), f = x - i; return [c.root[i * 2] * (1 - f) + c.root[j * 2] * f, c.root[i * 2 + 1] * (1 - f) + c.root[j * 2 + 1] * f]; }
  _liveBody(dt) {
    const A = this.action; if (!A) return [];
    A.t += dt * A.speed; if (this._prev) this._prev.t += dt * this._prev.speed;
    if (A.name === this.idleClip) this._idleT = A.t;
    if (A.t >= A.dur && !A.loop) { if (A.hold) A.t = A.dur; else { const nx = A.then; this.events.dispatchEvent(new CustomEvent('moveend', { detail: A.name })); this.play(nx, { fade: .45 }); return this._liveBody(0); } }
    if (A.root || this.rootMotion) { const r = this._rootAt(A.name, A.t % A.dur); if (!A.r0 || A.t < A._lt) A.r0 = r; A._lt = A.t;
      const fwd = (r[0] - A.r0[0]) * this.hipH, lat = (r[1] - A.r0[1]) * this.hipH; A.r0 = r; this.root.position.add(V().set(lat, 0, fwd).applyQuaternion(this.root.quaternion)); }
    if (this._blend < 1) { this._blend = Math.min(1, this._blend + dt / this._blendDur); const w = ss(this._blend);
      if (w < 1 && this._prev) return [{ name: this._prev.name, t: this._prev.t, loop: this._prev.loop, w: 1 - w }, { name: A.name, t: A.t, loop: A.loop, w }]; }
    this._prev = null; return [{ name: A.name, t: A.t, loop: A.loop }];
  }
  face(name, { loop = false, intensity = 1, fade = .35, speed = 1, head = 1 } = {}) {
    const c = this.faceClips[name]; if (!c) { console.warn('[adriana] no face anim', name); return this; }
    this.faceLayers.forEach(l => l.out = true);
    this.faceLayers.push({ c, name, t: 0, loop, k: intensity, w: 0, fade, speed, head, out: false });
    return this;
  }
  stopFace() { this.faceLayers.forEach(l => l.out = true); return this; }
  emote(name, { intensity = 1, dur = null, fade = .25 } = {}) {
    name = EMO_ALIASES[name] || name; const d = this.emoDefs[name]; if (!d) { console.warn('[adriana] no emotion', name); return this; }
    if (name === 'neutral') { this.emotions.forEach(e => e.out = true); return this; }
    this.emotions.forEach(e => { if (!e.short) e.out = true; });
    this.emotions.push({ d, name, k: intensity, w: 0, t: 0, dur: dur ?? d.dur ?? null, fade, out: false, short: !!d.dur });
    return this;
  }
  setMorph(name, v) { const i = this.short[name] ?? this.nameIdx[name]; if (i === undefined) return this; if (v == null) delete this.manual[i]; else this.manual[i] = v; return this; }
  setARKit(obj) { this.arkit = obj || {}; return this; }
  lookAt(target) { this.look.target = target ? (target.isVector3 ? target : V().fromArray(target)) : null; return this; }

  /* ---------------- speech ---------------- */
  // browser voices (Chrome desktop: "Google русский", Android/iOS: system voices). Works inside sandboxed pages.
  say(text, { voice = null, lang = 'ru-RU', rate = 1, pitch = 1.05, emotion = null, onWord = null } = {}) {
    text = String(text).replace(/\+/g, '');
    if (!('speechSynthesis' in window)) return this.sayText(text, { rate });
    this._stopVoice(); if (emotion) this.emote(emotion);
    const u = new SpeechSynthesisUtterance(text); u.lang = lang; u.rate = rate; u.pitch = pitch;
    const v = typeof voice === 'string' ? Adriana.voices().find(x => x.name === voice) : voice || Adriana.pickVoice(lang); if (v) { u.voice = v; u.lang = v.lang; }
    const vis = textToVisemes(text, rate); const sp = { seq: vis.seq, t0: null, text, utter: u, dur: vis.dur };
    return new Promise(res => {
      let started = false; const done = () => { clearTimeout(guard); if (this._speech === sp) this._speech = null; res(); };
      // some engines never fire onstart (or are silent): fall back to timed visemes so she still talks
      const guard = setTimeout(() => { if (!started) { sp.t0 = performance.now() / 1000; this._speech = sp; setTimeout(done, vis.dur * 1000 + 200); } }, 900);
      u.onstart = () => { started = true; sp.t0 = performance.now() / 1000; this._speech = sp; };
      u.onboundary = e => { if (sp.t0 == null || e.name !== 'word') return; const s = vis.seq.find(x => x.ci >= e.charIndex); if (s) sp.t0 = performance.now() / 1000 - s.t; onWord && onWord(e.charIndex); };
      u.onend = u.onerror = done; this._speechEnd = done;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    });
  }
  // silent lipsync from text only (subtitles / when no voice is available)
  sayText(text, { rate = 1, emotion = null } = {}) {
    this._stopVoice(); if (emotion) this.emote(emotion);
    const vis = textToVisemes(String(text), rate); const sp = { seq: vis.seq, t0: performance.now() / 1000, text: String(text).replace(/\+/g, ''), dur: vis.dur }; this._speech = sp;
    return new Promise(res => { const done = () => { clearTimeout(tm); if (this._speech === sp) this._speech = null; res(); }; const tm = setTimeout(done, vis.dur * 1000 + 100); this._speechEnd = done; });
  }
  // Google translate voice (needs a normal browser tab + internet); falls back to browser voice
  async sayGoogle(text, { lang = 'ru', rate = 1, emotion = null } = {}) {
    this._stopVoice(); const gen = this._gen; if (emotion) this.emote(emotion);
    for (const p of splitForTTS(String(text).replace(/\+/g, ''))) {
      if (this._gen !== gen) return;
      const a = new Audio(); a.src = googleTTSUrl(p, lang); a.playbackRate = rate;
      const ok = await new Promise(r => { const tm = setTimeout(() => r(false), 4000); a.onloadedmetadata = () => { clearTimeout(tm); r(isFinite(a.duration) && a.duration > 0); }; a.onerror = () => { clearTimeout(tm); r(false); }; a.load(); });
      if (!ok) { this.events.dispatchEvent(new CustomEvent('ttsfallback')); await this.say(p, { lang, rate }); continue; }
      const vis = textToVisemes(p, 1), lead = .06, body = Math.max(.2, a.duration - .14);
      vis.seq.forEach(s => { s.t = lead + s.t / vis.dur * body; s.d = s.d / vis.dur * body; });
      const sp = { seq: vis.seq, t0: null, el: a, text: p }; this._speech = sp;
      await new Promise(r => { a.onended = r; a.onerror = r; a.onplay = () => { sp.t0 = performance.now() / 1000; }; a.play().catch(r); this._speechEnd = r; });
      if (this._speech === sp) this._speech = null;
    }
  }
  static voices(lang) { const vs = ('speechSynthesis' in window) ? speechSynthesis.getVoices() : []; return lang ? vs.filter(v => v.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase())) : vs; }
  static pickVoice(lang = 'ru-RU') {
    const vs = Adriana.voices(lang); const fem = /female|женск|milena|irina|alena|anna|katya|dariya|svetlana|samantha|victoria|zira|hedda|katja|marlene|lesya|paulina|amelie|alice|monica|zosia|google/i;
    return vs.find(v => /google/i.test(v.name)) || vs.find(v => fem.test(v.name)) || vs[0] || null;
  }
  // own audio (url, Blob, ArrayBuffer, AudioBuffer) — exact lipsync from the sound; routable into a recorder
  async sayAudio(src, { text = '', emotion = null, ctx = null, destination = null } = {}) {
    this._stopVoice(); if (emotion) this.emote(emotion);
    const ac = ctx || this.audioContext || (this.audioContext = new (window.AudioContext || window.webkitAudioContext)()); if (ac.state === 'suspended') await ac.resume();
    let buf = src; if (!(src instanceof AudioBuffer)) { const ab = src instanceof ArrayBuffer ? src : src instanceof Blob ? await src.arrayBuffer() : await (await fetch(src)).arrayBuffer(); buf = await ac.decodeAudioData(ab.slice(0)); }
    const an = analyzeAudioBuffer(buf, 60); const node = ac.createBufferSource(); node.buffer = buf; node.connect(destination || ac.destination);
    const sp = { frames: an, t0: null, src: node, ac, text, dur: buf.duration }; this._speech = sp;
    return new Promise(res => { node.onended = () => { if (this._speech === sp) this._speech = null; res(); }; this._speechEnd = res; node.start(); sp.t0 = ac.currentTime; });
  }
  /** stop everything that talks (voice, Google chunks, perform scripts) */
  stopSpeaking() { this._gen = (this._gen || 0) + 1; this._stopVoice(); }
  _stopVoice() {
    const s = this._speech; this._speech = null;
    if (s?.el) s.el.pause(); if (s?.src) { try { s.src.stop(); } catch (e) { } } if (s?.utter && 'speechSynthesis' in window) speechSynthesis.cancel();
    if (this._speechEnd) { const f = this._speechEnd; this._speechEnd = null; f(); }
  }
  /** progress of the current phrase 0..1 and its text (for subtitles) */
  speechProgress() {
    const s = this._speech; if (!s || s.t0 == null) return null; let t, d;
    if (s.el) { t = s.el.currentTime; d = s.el.duration || 1; } else if (s.frames) { t = s.ac.currentTime - s.t0; d = s.dur; } else { t = performance.now() / 1000 - s.t0; d = s.dur || 1; }
    return { text: s.text || '', p: clamp(t / d, 0, 1) };
  }
  _lipTarget() {
    const s = this._speech; if (!s || s.t0 == null) return null;
    if (s.frames) { const t = s.ac.currentTime - s.t0, f = s.frames, i = Math.floor(t * f.fps); return f.frames[clamp(i, 0, f.frames.length - 1)] || null; }
    return visAt(s.seq, s.el ? s.el.currentTime : performance.now() / 1000 - s.t0);
  }

  /**
   * Perform a tagged script live, sentence by sentence:
   *   await adr.perform('[smile] Привет! [move:salute] Я Адриана. [cam:close][wink] Пока.', { engine:'browser', onTag })
   * Tags fire when the sentence that holds them starts (cam/fx tags go to onTag for the host page).
   */
  async perform(src, { engine = 'browser', lang = 'ru-RU', voice = null, rate = 1, onTag = null, onSentence = null } = {}) {
    const { sentences } = typeof src === 'string' ? parseScript(src) : src; this.stopSpeaking(); const gen = this._gen; const ctx = this.tagContext();
    for (const s of sentences) {
      if (this._gen !== gen) return;
      const fire = list => list.forEach(tg => { const T = parseTag(tg, ctx);
        if (T.kind === 'emo') this.emote(T.name, { dur: T.dur }); else if (T.kind === 'move') this.play(T.name, T.dur ? { loop: true } : {});
        else if (T.kind === 'face') this.face(T.name, { intensity: .9 }); else if (T.kind === 'idle') this.idle(T.name);
        if (T.kind === 'move' && T.dur) setTimeout(() => this.idle(), T.dur * 1000);
        onTag && onTag(T); });
      s.tokens.forEach(t => fire(t.tags)); onSentence && onSentence(s.text);
      if (!s.text) continue;
      if (engine === 'google') await this.sayGoogle(s.text, { lang: lang.slice(0, 2), rate }); else if (engine === 'silent') await this.sayText(s.text, { rate }); else await this.say(s.text, { lang, voice, rate });
      if (this._gen !== gen) return;
      await new Promise(r => setTimeout(r, /[?!]$/.test(s.text) ? 260 : 180));
    }
  }

  /* ---------------- live update: builds a pose object, then the same stateless core ---------------- */
  update(dt) {
    dt = Math.min(dt, .1); this.t += dt; const T = this.t;
    const body = this._liveBody(dt); this.poseBody(body);
    if (this.xtra) { // live breast spring (same physics as the video renderer) + relaxed fingers
      const p = this.breastPoint(V()), h = Math.min(Math.max(dt, 1e-3), .05);
      if (!this._jp) { this._jp = [p.clone(), p.clone()]; this._jx = V(); this._jv = V(); }
      const a = p.clone().addScaledVector(this._jp[1], -2).add(this._jp[0]).multiplyScalar(1 / (h * h)); if (a.length() > 60) a.setLength(60);
      const w = 2 * Math.PI * 2.3, z = .22, acc = this._jx.clone().multiplyScalar(-w * w).addScaledVector(this._jv, -2 * z * w).sub(a);
      this._jv.addScaledVector(acc, h); this._jx.addScaledVector(this._jv, h); this._jp = [this._jp[1], p];
      this.poseExtras({ fingers: 1, jiggle: this._jx });
    }
    const face = [];
    for (const L of this.faceLayers) {
      L.t += dt * L.speed; if (L.t > L.c.dur) { if (L.loop) L.t %= L.c.dur; else L.out = true; }
      L.w = L.out ? Math.max(0, L.w - dt / L.fade) : Math.min(1, L.w + dt / L.fade);
      face.push({ name: L.name, t: Math.min(L.t, L.c.dur), k: L.w * L.k, head: L.w * L.head });
    }
    this.faceLayers = this.faceLayers.filter(L => !(L.out && L.w <= 0));
    const faceActive = this.faceLayers.reduce((a, L) => Math.max(a, L.w), 0);
    const emo = [];
    for (const E of this.emotions) {
      E.t += dt; if (E.dur && E.t > E.dur) E.out = true;
      E.w = E.out ? Math.max(0, E.w - dt / E.fade) : Math.min(1, E.w + dt / E.fade); emo.push({ name: E.name, k: ss(E.w) * E.k, t: E.t });
    }
    this.emotions = this.emotions.filter(E => !(E.out && E.w <= 0));
    // lips (attack/release smoothing)
    const tgt = this._lipTarget() || { jaw: 0 }, S = this._lipsS;
    for (const k of ['jaw', 'V_Open', 'V_Explosive', 'V_Dental_Lip', 'V_Tight_O', 'V_Tight', 'V_Wide', 'V_Affricate', 'V_Lip_Open']) { const x = tgt[k] || 0, a = 1 - Math.pow(1 - (x > (S[k] || 0) ? .55 : .32), dt * 60); S[k] = (S[k] || 0) + (x - (S[k] || 0)) * a; }
    this.speaking = lerp(this.speaking, this._speech ? 1 : 0, 1 - Math.pow(.02, dt));
    // blink
    let blink = 0;
    if (this.autoBlink) { this._blinkT -= dt; if (this._blinkT <= 0) { this._blinkPh = 0; this._blinkT = 1.8 + Math.random() * 4 + (Math.random() < .2 ? -1.5 : 0); }
      if (this._blinkPh >= 0) { this._blinkPh += dt / .17; blink = (this._blinkPh < .45 ? ss(this._blinkPh / .45) : ss(1 - (this._blinkPh - .45) / .55)) * Math.max(0, 1 - faceActive * .6); if (this._blinkPh >= 1) this._blinkPh = -1; } }
    // look (smoothed)
    let ly = 0, lp = 0; if (this.look.target) [ly, lp] = this.lookAngles(this.look.target);
    const L = this.look, lk = 1 - Math.pow(.03, dt);
    L.yaw = lerp(L.yaw, clamp(ly, -.7, .7) * .55 * this.lookWeight, lk); L.pitch = lerp(L.pitch, clamp(lp, -.4, .4) * .5 * this.lookWeight, lk);
    L.eyeYaw = lerp(L.eyeYaw, clamp(ly - L.yaw, -.4, .4), 1 - Math.pow(.001, dt)); L.eyePitch = lerp(L.eyePitch, clamp(lp - L.pitch, -.3, .3), 1 - Math.pow(.001, dt));
    // micro motion + saccades
    const mic = this.micro * (1 - faceActive * .7);
    const S2 = this._sac; S2.t -= dt; if (this.saccades && S2.t <= 0) { S2.t = .4 + Math.random() * 2.2; S2.y = (Math.random() - .5) * .12; S2.p = (Math.random() - .5) * .06; }
    const sk = this.saccades ? (1 - faceActive) : 0, talkNod = (this._lipsS.jaw || 0) * this.speaking;
    this.poseFace({
      face, emo, arkit: this.arkit, manual: this.manual, blink, look: { ...L }, sp: this.speaking, lips: this.speaking > .01 ? S : null,
      head: [noise1(T * .35, 1) * .03 * mic + Math.sin(T * 9.5) * .025 * talkNod, noise1(T * .27, 2) * .045 * mic, noise1(T * .22, 3) * .02 * mic], sac: [S2.y * sk, S2.p * sk],
    });
    return this;
  }
}

/* ---------- camera shots (metres around the head; shared by the studio and the MP4 renderer) ---------- */
//  d: distance, yaw: deg around her, h: camera height above the target, ty: target below the eyes, w: min visible width, fov, roll
export const SHOTS = {
  xclose: { d: .42, yaw: 6, h: .02, ty: -.03, w: .22, fov: 28, roll: -1 },
  close: { d: .62, yaw: 14, h: .03, ty: -.06, w: .3, fov: 28, roll: 1 },
  face: { d: .85, yaw: -10, h: .05, ty: -.1, w: .42, fov: 28, roll: 0 },
  medium: { d: 1.45, yaw: 12, h: .06, ty: -.3, w: .62, fov: 30, roll: 0 },
  waist: { d: 1.9, yaw: -14, h: .05, ty: -.42, w: .8, fov: 30, roll: 0 },
  wide: { d: 2.9, yaw: -16, h: .0, ty: -.62, w: 1.15, fov: 30, roll: 0 },
  full: { d: 4.1, yaw: 10, h: -.15, ty: -.75, w: 1.5, fov: 30, roll: 0 },
  low: { d: 1.5, yaw: 24, h: -.75, ty: -.35, w: .7, fov: 34, roll: -5 },
  high: { d: 1.4, yaw: -12, h: .75, ty: -.2, w: .6, fov: 30, roll: 2 },
  dutch: { d: 1.0, yaw: -24, h: .05, ty: -.12, w: .45, fov: 30, roll: 10 },
  profile: { d: .75, yaw: 55, h: .03, ty: -.06, w: .35, fov: 28, roll: 0 },
};
/** place a PerspectiveCamera for a shot: s = SHOTS[name] (or interpolated copy), target = head position (Vector3) */
export function placeCamera(camera, s, target, { yawBase = 0, n1 = 0, n2 = 0, amp = 0 } = {}) {
  const fov = s.fov || 30, tanV = Math.tan(THREE.MathUtils.degToRad(fov) / 2), tanH = tanV * camera.aspect;
  const d = Math.max(s.d, (s.w || 0) / 2 / Math.max(1e-3, tanH));
  const tgt = target.clone(); tgt.y += s.ty;
  const yaw = THREE.MathUtils.degToRad(s.yaw) + yawBase, up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), right = new THREE.Vector3().crossVectors(up, dir).normalize();
  const pos = tgt.clone().addScaledVector(dir, d); pos.y += s.h || 0;
  pos.addScaledVector(right, n1 * amp * d).addScaledVector(up, n2 * amp * d);
  camera.fov = fov; camera.position.copy(pos); camera.up.set(0, 1, 0); camera.lookAt(tgt); camera.rotateZ(THREE.MathUtils.degToRad((s.roll || 0) + n1 * amp * 8));
  camera.near = Math.max(.02, d * .05); camera.far = 200; camera.updateProjectionMatrix();
  return { pos, tgt, d };
}
