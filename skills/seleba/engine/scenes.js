// SELEBA scene library. Every scene: SCENES.name = async (s, b, setPost) => (T, lt, left) => overlayHTML?
// b = beat from plan (t0/t1 voice window, s/e scene window, words, plus scene args).
import {THREE, RoundedBoxGeometry, SCENES, PLAN, W, H, FPS, CAM, C2D, C, col, M, mat, F2, cl, lerp, eo, eio, eb, hash, T3, T3fit, lat,
  img, cover, rr, txt, mediaPlane, cardPlane, canvasTex, frameUrl, aspectOf, media, setBg, phone, star4, pill, tag, chain, ribbon, blob, appCard,
  pop, fly, spin, setCam, orbit, camOrbit, at, wordT} from './core.js';

const arr = x => x == null ? [] : Array.isArray(x) ? x : [x];
const items = (x) => arr(x).map(v => typeof v === 'string' ? {t: v} : v);
const PALS = ['hot', 'acid', 'blue', 'red', 'lime', 'purple', 'orange'];
const pal = k => col(PALS[k % PALS.length]);

// ---- shared decorations: 3D title lines, keychain tags, stars ----
function titleLines(s, b, o = {}) {
  const lines = arr(b.title); const fonts = ['climate', 'archivo', 'bagel'];
  return lines.map((l, k) => { const font = b.font || o.font || fonts[k % 2];
    const m = T3fit(l, o.maxW || 9, {font, size: (o.size || 1.1) * (k ? .78 : 1), puff: font === 'bagel', mat: mat(arr(b.mat)[k] || (font === 'bagel' ? 'puffy:pink' : k ? 'chrome:#ffd1ec' : 'chrome'))});
    m.userData.t0 = at(b, arr(b.titleAt)[k], k, Math.max(2, lines.length)); s.add(m); return m; });
}
function tagSet(s, b, list, o = {}) {
  return items(list).map((it, k, a) => { const g = tag(it.t, {size: it.size || o.size || .42, tmat: M.gloss(col(it.color) || pal(k)), base: it.base ? mat(it.base) : M.chrome()});
    g.userData.t0 = at(b, it.at, k, a.length); s.add(g); return g; });
}
function stars(s, n = 3) { return Array.from({length: n}, (_, k) => { const m = star4(.3 + k * .08); s.add(m); return m; }); }
const tagSpots = [[-3.4, 1.9, 1.3], [3.3, 1.2, 1.5], [-2.6, -2.1, 1.6], [3.0, -1.9, 1.2], [0, 2.8, 1.1], [0, -2.9, 1.4]];

// =============== HOST: full-frame host clip, light 3D on top ===============
SCENES.host = async (s, b) => {
  s.background = new THREE.Color('#000');
  const ref = b.media || 'clip:host_lambo_b'; const asp = aspectOf(ref);
  let hp, bgp;
  if (asp >= 1.3) { hp = mediaPlane(ref, 16, 9, {start: b.start || 0}); s.add(hp); }
  else { bgp = mediaPlane(ref, 16, 9, {start: b.start || 0}); bgp.material.color = new THREE.Color('#555'); s.add(bgp); hp = mediaPlane(ref, 9 * asp * .96, 9 * .96, {r: .3, start: b.start || 0}); hp.position.z = .5; s.add(hp); }
  const tl = titleLines(s, b, {size: 1.05, maxW: 10}); const tg = tagSet(s, b, b.tags, {size: .4}); const st = b.title ? stars(s, 3) : [];
  return (T, lt) => {
    hp.userData.set(lt); bgp && bgp.userData.set(lt);
    tl.forEach((m, k) => { fly(m, T, m.userData.t0, [0, k ? -6 : 6, 4], [k ? 1.2 : -1.0, k ? -1.0 : 1.3, 1.2 + k * .2], .4); spin(m, T, .8 + k * .1, .18); });
    tg.forEach((g, k) => { pop(g, T, g.userData.t0); const p = tagSpots[k % 6]; g.position.set(p[0] * 1.15, p[1] * 1.05, p[2]); spin(g, T, 1 + k * .2, .3); });
    st.forEach((m, k) => { m.position.set([-5.2, 5, 4.1][k], [2.6, 2.3, -2.6][k], 1.3); m.rotation.z = T * (1 + k * .3); pop(m, T, b.t0 + .3 + k * .12); });
    const push = lerp(0, .7, eio(lt / (b.e - b.s)));
    const ZK = PLAN.zk || 1.32; setCam([Math.sin(lt * 1.7) * .08, Math.cos(lt * 1.3) * .05, (15.2 - push * 1.6) / ZK], [Math.sin(lt * .5) * .1, 0, 0], Math.sin(lt * .8) * .012);
  };
};

// =============== HOST CARD: host clip on rounded 3D card in a styled world ===============
SCENES.host_card = async (s, b) => {
  setBg(s, b.bg || 'grad:pink'); const ref = b.media || 'clip:host_lambo_c'; const asp = aspectOf(ref);
  const w = asp >= 1 ? 7 : 3.6; const hp = mediaPlane(ref, w, w / asp, {r: w * .04, start: b.start || 0}); s.add(hp);
  const tl = titleLines(s, b, {size: .9}); const tg = tagSet(s, b, b.tags); const st = stars(s, 2);
  const ch = b.tags ? [chain([[-6, 4.5, 0], [-4.4, 2.8, .6], [-3.4, 2, 1.2]], 18), chain([[6, 4.5, 0], [4.6, 2.6, .5], [3.6, 1.3, 1.4]], 18)] : [];
  ch.forEach(c => s.add(c));
  return (T, lt) => {
    hp.userData.set(lt); hp.position.set(0, 0, -1); hp.rotation.y = Math.sin(lt * .4) * .12;
    tl.forEach((m, k) => { pop(m, T, m.userData.t0); m.position.set(0, (k ? -1 : 1) * (asp >= 1 ? 2.75 : 1.8) + (asp >= 1 ? 0 : 0), 1.2); if (asp < 1) m.position.x = k ? 3.6 : -3.6; spin(m, T, .9, .2); });
    tg.forEach((g, k) => { pop(g, T, g.userData.t0); const p = tagSpots[k % 6]; g.position.set(p[0], p[1] * .9, p[2]); spin(g, T, 1.1 + k * .15, .3); });
    st.forEach((m, k) => { m.position.set(k ? 4.9 : -4.9, k ? -2.5 : 2.6, .4); m.rotation.z = T * (k ? -1 : 1); });
    camOrbit(b, lt, {r0: 10.5, r1: 8.4});
  };
};

// =============== TITLE: big chrome / puffy 3D words ===============
SCENES.title = async (s, b) => {
  setBg(s, b.bg || 'poster'); const tl = titleLines(s, b, {size: b.size || 1.4, maxW: 11}); const st = stars(s, 4);
  const sub = b.sub ? T3fit(b.sub, 9, {font: 'archivo', size: .38, mat: M.gloss(col(b.subColor || 'acid'))}) : null; sub && s.add(sub);
  const bl = b.blobs ? [blob(.9, C.pink), blob(.6, C.acid), blob(.7, C.blue)] : []; bl.forEach(x => s.add(x));
  return (T, lt) => {
    const n = tl.length; tl.forEach((m, k) => { const y = (n - 1) / 2 * 1.5 - k * 1.5; fly(m, T, m.userData.t0, [0, y + 6 * (k % 2 ? -1 : 1), 3], [0, y, 0], .45); m.rotation.y = Math.sin(T * .7 + k) * .22; m.rotation.x = Math.sin(T * .5 + k) * .06; });
    if (sub) { pop(sub, T, at(b, b.subAt, 1, 2)); sub.position.set(0, -(n - 1) / 2 * 1.5 - 1.3, .4); }
    st.forEach((m, k) => { m.position.set([-5.4, 5.2, -4.6, 4.8][k], [2.5, 2.2, -2.4, -2.6][k], 0); m.rotation.z = T * (1 + k * .25); pop(m, T, b.t0 + .2 + k * .1); });
    bl.forEach((x, k) => { x.position.set([-4.8, 4.6, 3.6][k], [-1.8, 2.6, -2.5][k] + Math.sin(T + k) * .2, -1); x.rotation.y = T * .4; });
    camOrbit(b, lt, {r0: 12, r1: 9.5});
  };
};

// =============== TAGS: keychain tags on chains around a hero (media or word) ===============
SCENES.tags = async (s, b) => {
  setBg(s, b.bg || '#050505'); let hero = null;
  if (b.media) { const asp = aspectOf(b.media); const w = asp >= 1 ? 6.2 : 3.2; hero = mediaPlane(b.media, w, w / asp, {r: w * .04}); s.add(hero); }
  else if (b.title) { hero = new THREE.Group(); const plate = pill(7.6, 2.1, .3, M.chromeTint('#cfcfd6'), .6); const t = T3fit(arr(b.title)[0], 6.6, {font: 'climate', size: .95, mat: M.gloss(col(b.color || 'red'))}); t.position.z = .4; hero.add(plate, t); s.add(hero); }
  const tg = tagSet(s, b, b.tags || b.items, {size: .5});
  const chs = [chain([[-6.5, 3.2, -1], [-3, 2.3, 0], [0, 1.8, .3], [3.5, 2.5, 0], [6.5, 3.6, -1]], 60), chain([[-6, -3.6, -1], [-2, -2.6, .4], [2, -2.8, .2], [6, -3.4, -1]], 50)]; chs.forEach(c => s.add(c));
  return (T, lt) => {
    if (hero) { const p = eo((T - b.s) / .6); hero.position.set(0, lerp(4, 0, p), 0); spin(hero, T, .5, .12); hero.userData.set && hero.userData.set(lt); }
    tg.forEach((g, k) => { pop(g, T, g.userData.t0); const p = tagSpots[k % 6]; g.position.set(p[0] * 1.1, p[1], p[2]); spin(g, T, 1.1 + k * .17, .4); });
    camOrbit(b, lt, {r0: 12, r1: 9, h0: -1, h1: 1.2});
  };
};

// =============== PHONE: 3D phone with clip/screenshot + notification pills ===============
SCENES.phone = async (s, b) => {
  setBg(s, b.bg || 'poster:#0a0a0a'); const ph = phone(b.media, 5.2, {mat: b.phoneColor ? M.chromeTint(b.phoneColor) : null}); s.add(ph);
  const tl = titleLines(s, b, {size: .8, maxW: 4.4});
  const nts = items(b.notes || b.items).map((n, k, a) => { const c = cardPlane(3.6, .82, 760, (x, w, h) => { x.fillStyle = n.color ? col(n.color) : (k === a.length - 1 && a.length > 2 ? '#ff2b2b' : '#fff'); rr(x, 0, 0, w, h, 40); x.fill();
      txt(x, n.icon || ['🔔', '💸', '❤️', '📉', '⚠️'][k % 5], 26, h * .7, '58px sans-serif', '#000'); const dark = (k === a.length - 1 && a.length > 2 && !n.color); x.font = '38px ' + F2.arch; let tt = lat(n.t).toUpperCase(); while (x.measureText(tt).width > w - 140 && tt.length > 4) tt = tt.slice(0, -2);
      txt(x, tt, 112, h * .63, '38px ' + F2.arch, dark ? '#fff' : '#111'); });
    c.userData.t0 = at(b, n.at, k, a.length); s.add(c); return c; });
  return (T, lt) => {
    ph.userData.screen.userData.set && ph.userData.screen.userData.set(lt); ph.position.set(-2.4, 0, 0); ph.rotation.y = .35 + Math.sin(lt * .5) * .1;
    tl.forEach((m, k) => { pop(m, T, m.userData.t0); m.position.set(2.5, 1.95 - k * 1.0, 1.3); m.rotation.y = -.25 + Math.sin(T * .8) * .1; });
    const y0 = tl.length ? 2.4 - tl.length * 1.1 : 1.8;
    nts.forEach((c, k) => { pop(c, T, c.userData.t0, 1, .4); c.position.set(2.6, y0 - k * .98, .6 + k * .1); c.rotation.y = -.3; });
    camOrbit(b, lt, {r0: 11, r1: 9, a0: .5, a1: -.35, h0: .8, h1: .2, t: [.3, 0, 0]});
  };
};

// =============== CARDS: app-store style cards (kicker / title / price / image) ===============
SCENES.cards = async (s, b) => {
  setBg(s, b.bg || C.grey); const list = items(b.cards || b.items);
  const ims = await Promise.all(list.map(c => c.media ? img(frameUrl(c.media, 1)) : null));
  const n = list.length, cw = Math.min(2.8, 9 / n);
  const cards = list.map((c, k) => { const bgc = col(c.color || PALS[k % 7]); const fg = ['acid', 'lime', '#e6ff3a', 'grey', 'white'].includes(c.color || PALS[k % 7]) ? '#111' : '#fff';
    const m = cardPlane(cw, cw * 1.9, 560, appCard({bg: bgc, photo: ims[k], py: 430, draw: (x, w, h) => {
      txt(x, lat(c.kicker || '').toUpperCase(), 40, 90, '600 34px ' + F2.mono, fg); let tt = lat(c.t || '').toUpperCase(); let fs = 86; x.font = fs + 'px ' + F2.arch; while (x.measureText(tt).width > w - 70 && fs > 30) { fs -= 4; x.font = fs + 'px ' + F2.arch; }
      x.fillStyle = fg; x.fillText(tt, 36, 200); txt(x, lat(c.price || ''), 40, 280, 'italic 48px ' + F2.ser, fg); if (!ims[k]) { x.fillStyle = 'rgba(0,0,0,.15)'; x.fillRect(0, 430, w, h); txt(x, c.icon || '★', w / 2, 820, '260px sans-serif', fg, 'center'); } }}));
    m.userData.t0 = at(b, c.at, k, n); s.add(m); return m; });
  const tl = titleLines(s, b, {size: .8});
  return (T, lt) => {
    cards.forEach((c, k) => { pop(c, T, c.userData.t0 - .1, 1, .5); c.position.set((k - (n - 1) / 2) * (cw + .35), 0, 0); c.rotation.y = (k - (n - 1) / 2) * -.16 + Math.sin(T * .6 + k) * .05; });
    tl.forEach((m, k) => { pop(m, T, m.userData.t0); m.position.set(0, -cw * .95 - .7 - k * .9, 1); });
    camOrbit(b, lt, {r0: 10.5, r1: 8.8});
  };
};

// =============== GALAXY: photos/clips orbiting a big word ===============
SCENES.galaxy = async (s, b) => {
  setBg(s, b.bg || 'poster'); const refs = arr(b.medias || b.media); const n = Math.max(8, refs.length);
  const cards = Array.from({length: n}, (_, k) => { const ref = refs[k % refs.length]; const c = mediaPlane(ref, 1.7, 2.2, {r: .12, start: k * .7}); s.add(c); return c; });
  const tl = titleLines(s, b, {size: 1});
  return (T, lt) => {
    cards.forEach((c, k) => { const a = k / n * Math.PI * 2 + lt * .25; const r = 4.3 + (k % 3) * .6; c.position.set(Math.sin(a) * r, (k % 4 - 1.5) * 1.05, Math.cos(a) * r - 1); c.lookAt(CAM.position); pop(c, T, b.s + k * .05, 1, .4); c.userData.set(lt); });
    tl.forEach((m, k) => { pop(m, T, m.userData.t0); m.position.set(k * .6, .3 - k * 1.1, k * .4); spin(m, T, .9, .3); });
    setCam(orbit(lerp(11, 8.5, eo(lt / 2.5)), lt * .18 - .4, lerp(2.5, .6, eo(lt / 2))), [0, 0, 0]);
  };
};

// =============== COUNTER: number rolling from → to with chrome label ===============
SCENES.counter = async (s, b) => {
  setBg(s, b.bg || 'grad:night'); const lab = b.title ? T3fit(arr(b.title)[0], 9, {font: 'archivo', size: .6, mat: M.gloss(col(b.color || 'acid'))}) : null; lab && s.add(lab);
  const st = stars(s, 3); const coins = Array.from({length: 14}, (_, k) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, .07, 40), M.chromeTint('#ffd34d')); m.rotation.x = Math.PI / 2; s.add(m); return m; });
  const from = +b.from || 0, to = +b.to || 1000000; const t0 = at(b, b.at, 0, 1), dur = b.dur || Math.max(.8, (b.t1 - t0) * .8);
  const fmt = v => (b.prefix || '') + Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (b.suffix || '');
  return (T, lt) => {
    lab && (pop(lab, T, b.t0), lab.position.set(0, -1.9, .5), spin(lab, T, .8, .15));
    st.forEach((m, k) => { m.position.set([-5, 5, 0][k], [2.4, 2, 3.1][k], -1); m.rotation.z = T * (1 + k * .3); });
    coins.forEach((m, k) => { const u = ((lt * .35 + hash(k)) % 1); m.position.set((hash(k + 3) - .5) * 12, lerp(5, -5, u), -2 - hash(k + 9) * 3); m.rotation.z = T * 2 + k; });
    camOrbit(b, lt, {r0: 11, r1: 9.5});
    const v = lerp(from, to, eio((T - t0) / dur)); const s1 = fmt(v);
    C2D.save(); C2D.font = '230px ' + F2.climate; C2D.textAlign = 'center'; let fs = 230; while (C2D.measureText(s1).width > 1700 && fs > 80) { fs -= 10; C2D.font = fs + 'px ' + F2.climate; }
    const g = C2D.createLinearGradient(0, 380, 0, 640); g.addColorStop(0, '#fff'); g.addColorStop(.45, '#9a9aa8'); g.addColorStop(.5, '#16161c'); g.addColorStop(.62, '#b8b8c8'); g.addColorStop(1, '#fff');
    C2D.fillStyle = g; C2D.shadowColor = 'rgba(0,0,0,.6)'; C2D.shadowBlur = 30; C2D.fillText(s1, 960, 560 + 20 * (1 - eb((T - b.t0) / .4))); C2D.restore();
  };
};

// =============== CHAT: floating message bubbles (DM, comments) ===============
SCENES.chat = async (s, b) => {
  setBg(s, b.bg || 'grad:blue'); const msgs = items(b.msgs || b.items);
  const bub = msgs.map((m, k, a) => { const me = m.from === 'me'; const lines = []; const words = String(m.t).split(' '); let cur = '';
    const cx = document.createElement('canvas').getContext('2d'); cx.font = '44px ' + F2.unb;
    for (const w of words) { if (cx.measureText(cur + ' ' + w).width > 760 && cur) { lines.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; } lines.push(cur);
    const hpx = 80 + lines.length * 62; const wpx = Math.min(900, 80 + Math.max(...lines.map(l => cx.measureText(l).width)));
    const c = cardPlane(wpx / 150, hpx / 150, wpx, (x, w, h) => { x.fillStyle = me ? col(m.color || 'hot') : '#fff'; rr(x, 0, 0, w, h, 46); x.fill(); lines.forEach((l, i) => txt(x, l, 40, 82 + i * 62, '44px ' + F2.unb, me ? '#fff' : '#111')); });
    c.userData.me = me; c.userData.h = hpx / 150; c.userData.w = wpx / 150; c.userData.t0 = at(b, m.at, k, a.length); s.add(c); return c; });
  const who = b.title ? T3fit(arr(b.title)[0], 6, {font: 'bagel', size: .7, puff: 1, mat: M.puffy('#fff')}) : null; who && s.add(who);
  return (T, lt) => {
    let y = 0; const vis = bub.filter(c => T >= c.userData.t0); const tot = vis.reduce((a, c) => a + c.userData.h + .25, 0);
    let yy = Math.min(2.6, tot / 2);
    bub.forEach(c => { if (T < c.userData.t0) { c.visible = false; return; } pop(c, T, c.userData.t0, 1, .35); const tx = c.userData.me ? 1.8 - c.userData.w / 2 + 1.2 : -1.8 + c.userData.w / 2 - 1.2;
      c.position.set(tx, yy - c.userData.h / 2, 0); yy -= c.userData.h + .25; c.rotation.y = c.userData.me ? -.12 : .12; });
    who && (pop(who, T, b.s), who.position.set(-3.9, 2.2, .5), spin(who, T, .9, .2));
    camOrbit(b, lt, {r0: 10, r1: 8.6, h0: .5, h1: 0});
  };
};

// =============== VS: two medias face off with chrome VS + score ===============
SCENES.vs = async (s, b) => {
  setBg(s, b.bg || 'streaks'); const L = items(b.items); const ps = L.slice(0, 2).map((it, k) => { const p = mediaPlane(it.media || 'clip:host_lambo_b', 3.1, 4.1, {r: .2, start: k * 2}); s.add(p); return p; });
  const names = L.slice(0, 2).map((it, k) => { const m = T3fit(it.t || (k ? 'THEM' : 'YOU'), 3.2, {font: 'archivo', size: .55, mat: M.gloss(k ? C.acid : C.hot)}); s.add(m); return m; });
  const vs = T3('VS', {font: 'bagel', size: 1.3, puff: 1, mat: M.puffy('#fff')}); s.add(vs);
  const sc = b.score ? T3(b.score, {font: 'climate', size: .7}) : null; sc && s.add(sc);
  return (T, lt) => {
    ps.forEach((p, k) => { p.userData.set(lt); fly(p, T, b.s + k * .15, [k ? 9 : -9, 0, 0], [k ? 2.4 : -2.4, .2, 0], .5); p.rotation.y = k ? -.25 : .25; });
    names.forEach((m, k) => { pop(m, T, b.t0 + k * .2); m.position.set(k ? 2.4 : -2.4, -2.45, .6); });
    pop(vs, T, at(b, b.vsAt, 0, 1)); vs.position.set(0, .3, 1.2); vs.rotation.y = Math.sin(T * 2) * .4;
    sc && (pop(sc, T, at(b, b.scoreAt, 1, 2)), sc.position.set(0, 2.2, .8), spin(sc, T, 1, .2));
    camOrbit(b, lt, {r0: 11.5, r1: 9.9, h0: .4, h1: .2});
  };
};

// =============== PIXEL BREAK: media dissolves into flying cubes + word ===============
SCENES.pixels = async (s, b) => {
  setBg(s, b.bg || '#000'); const ref = b.media || 'clip:host_lambo_b'; const hp = mediaPlane(ref, 7.2, 4.05, {r: .2}); s.add(hp);
  const cx = 40, cy = 24, N = cx * cy; const cubes = new THREE.InstancedMesh(new THREE.BoxGeometry(.17, .17, .17), M.gloss('#fff'), N); s.add(cubes);
  const pix = await img(frameUrl(ref, b.breakAt || 1)); const cv = document.createElement('canvas'); cv.width = cx; cv.height = cy; const x2 = cv.getContext('2d'); if (pix) cover(x2, pix, 0, 0, cx, cy); const d = x2.getImageData(0, 0, cx, cy).data;
  const cc = new THREE.Color(); for (let i = 0; i < N; i++) { cc.setRGB(d[i * 4] / 255, d[i * 4 + 1] / 255, d[i * 4 + 2] / 255).convertSRGBToLinear(); cubes.setColorAt(i, cc); }
  const tl = titleLines(s, b, {size: .9}); const tb = at(b, b.breakWord, 0, 2); const tmp = new THREE.Object3D();
  return (T, lt) => {
    hp.userData.set(lt); const brk = T > tb ? eo((T - tb) / 1.6) : 0; hp.visible = brk < .03;
    for (let i = 0; i < N; i++) { const gx = i % cx, gy = Math.floor(i / cx); const bx = (gx - cx / 2 + .5) * .18, by = (cy / 2 - gy - .5) * .17;
      const dx = (hash(i) - .5) * 14, dy = (hash(i + 7) - .5) * 9, dz = hash(i + 3) * 8; tmp.position.set(bx + dx * brk, by + dy * brk, dz * brk); tmp.rotation.set(brk * 6 * hash(i + 1), brk * 6 * hash(i + 2), 0);
      tmp.scale.setScalar(brk < .02 ? .0001 : 1 - brk * .5); tmp.updateMatrix(); cubes.setMatrixAt(i, tmp.matrix); }
    cubes.instanceMatrix.needsUpdate = true;
    tl.forEach((m, k) => { pop(m, T, k ? tb + .3 : m.userData.t0); m.position.set(0, k ? -.9 : 2.9, k ? 1.5 : 1); if (!k && T > tb) m.visible = false; spin(m, T, 1, .3); });
    if (tl[1]) { tl[1].position.y = 0; }
    camOrbit(b, lt, {r0: 9.5, r1: 8.5, a0: -.2, a1: .2, h0: .3, h1: .1});
  };
};

// =============== RIBBON TYPE: giant white type + rainbow ribbon tube ===============
SCENES.ribbon = async (s, b) => {
  s.background = new THREE.Color(col(b.bg || '#000')); const lines = arr(b.title || 'WOW');
  const typ = cardPlane(16, 9, 1920, (x, w, h) => { x.fillStyle = col(b.color || '#fff'); x.textAlign = 'center'; const n = lines.length; lines.forEach((l, k) => { let fs = 330; x.font = fs + 'px ' + F2.arch; const tt = lat(l).toUpperCase(); while (x.measureText(tt).width > w * .92) { fs -= 10; x.font = fs + 'px ' + F2.arch; } x.fillText(tt, w / 2, h / 2 + (k - (n - 1) / 2) * fs * .95 + fs * .35); }); });
  typ.position.z = -2; s.add(typ);
  const rb = ribbon([[-9, -1, 1], [-5, .6, 1.6], [-2, -.4, 2], [1, 1, 1.6], [4, -.2, 2.2], [8, 1.2, 1.4]], ['cyan', 'lime', 'purple', 'hot', 'orange', 'lime'], .42); s.add(rb);
  const tg = tagSet(s, b, b.tags, {size: .42});
  return (T, lt) => {
    rb.geometry.setDrawRange(0, Math.floor(cl(lt / 1.2) * rb.geometry.index.count / 3) * 3);
    tg.forEach((g, k) => { pop(g, T, g.userData.t0); const p = tagSpots[(k + 2) % 6]; g.position.set(p[0], p[1] * 1.1, p[2] + 1); spin(g, T, 1, .25); });
    setCam(orbit(lerp(14, 11, eo(lt / 3)), Math.sin(lt * .4) * .25, .3), [0, 0, 0]);
  };
};

// =============== CLOTH GALLERY (port of cloth-works-gallery): posters flap like flags as the row scrolls ===============
SCENES.cloth = async (s, b) => {
  setBg(s, b.bg || '#f3f1ec'); const refs = arr(b.medias || b.media || ['clip:host_lambo_b', 'clip:host_lambo_c', 'clip:host_lambo_d', 'clip:host_lambo_e']);
  const names = arr(b.names); const n = Math.max(6, refs.length); const cw = 2.6, ch = cw / .9, pitch = cw * 1.12;
  const TILT = [-3, 4, -2.5, 5.5, -4, 3, -5, 2.5], DROP = [.05, -.05, .09, -.07, .03, .08, -.06, .02];
  const cards = Array.from({length: n}, (_, k) => { const p = mediaPlane(refs[k % refs.length], cw, ch, {start: k * 1.3}); p.geometry = new THREE.PlaneGeometry(cw, ch, 16, 18); p.userData.base = p.geometry.attributes.position.array.slice(); s.add(p); return p; });
  const dur = b.e - b.s;
  return (T, lt) => {
    const scroll = lerp(0, pitch * (n - 3), eio(lt / dur)); const vel = (lerp(0, pitch * (n - 3), eio((lt + .05) / dur)) - scroll) / .05;
    let active = 0, best = 1e9;
    cards.forEach((c, k) => { let x = k * pitch - scroll - pitch * 1.5; c.position.set(x, DROP[k % 8] * ch - .2, 0); c.rotation.z = -TILT[k % 8] * Math.PI / 180; c.userData.set(lt);
      if (Math.abs(x) < best) { best = Math.abs(x); active = k; }
      const pa = c.geometry.attributes.position, base = c.userData.base; const amp = cl(Math.abs(vel) / 6, 0, 1) * .55 + .05;
      for (let i = 0; i < pa.count; i++) { const u = base[i * 3] / cw + .5, v = base[i * 3 + 1] / ch + .5; const e = Math.min(1, .78 * Math.pow(Math.abs(u - .5) * 2, 1.4) + .32 * Math.pow((v - .5) * 2, 2));
        pa.array[i * 3 + 2] = amp * e * Math.sin(5.4 * u * Math.sign(vel || 1) + 2.2 * v - T * 9.5 + k * 1.7) + .25 * vel / 6 * (u - .5); }
      pa.needsUpdate = true; c.geometry.computeVertexNormals(); });
    setCam([0, .3, 9.2], [0, .1, 0]);
    const title = lat(names[active % Math.max(1, names.length)] || arr(b.title)[0] || '').toUpperCase();
    return `<div style="position:absolute;left:70px;top:60px;font:110px 'Archivo Black';color:${col(b.color || '#111')};letter-spacing:-2px;line-height:.92;max-width:900px">${title}</div>`;
  };
};

// =============== HELIX (port of helix-ribbon-hero): screenshots bent around a rising helix ===============
SCENES.helix = async (s, b) => {
  setBg(s, b.bg || '#f2140c'); const refs = arr(b.medias || b.media || ['clip:host_lambo_b', 'clip:host_lambo_c', 'clip:host_toilet_a', 'clip:host_lambo_e']);
  const per = 7, n = 12, R0 = 2.6, pitch = 1.6, dTh = Math.PI * 2 / per; const grp = new THREE.Group(); s.add(grp);
  const segs = Array.from({length: n}, (_, k) => { const ref = refs[k % refs.length]; const m0 = mediaPlane(ref, 1.5, 1, {start: k}); const tex = m0.material.map;
    const g = new THREE.CylinderGeometry(R0, R0, R0 * dTh / 1.5, 24, 1, true, k * dTh, dTh * .96);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({map: tex, side: THREE.DoubleSide, toneMapped: false})); m.position.y = -pitch * k / per * 1.0 * 1.0 * 1; m.userData = m0.userData; grp.add(m); return m; });
  const name = b.title ? arr(b.title) : ['HEY,', "I'M SELEBA"];
  return (T, lt) => {
    const u = eio(lt / (b.e - b.s)); segs.forEach((m, k) => { m.userData.set(lt); m.position.y = -k * pitch / per * per * .23; });
    grp.rotation.y = -u * Math.PI * 2.1; grp.position.y = lerp(-3.5, 3.5, u); grp.rotation.z = -17 * Math.PI / 180; grp.rotation.x = -.15;
    setCam([0, 0, 13], [0, 0, 0]);
    const sp = eio(cl((lt - .3) / 2.5)) * 520;
    return `<div style="position:absolute;left:0;right:0;top:210px;text-align:center;font:190px 'Oswald';color:#f7f3ee;line-height:.95;text-transform:uppercase">
      <div style="transform:translateX(${sp}px)">${lat(name[0])}</div><div style="transform:translateX(${-sp}px)">${lat(name[1] || '')}</div></div>`;
  };
};

// =============== FOLDING REEL (port): square cards flip over a hinge one after another ===============
SCENES.reel = async (s, b) => {
  setBg(s, b.bg || '#e9e9ec'); const refs = arr(b.medias || b.media || ['clip:host_lambo_b', 'clip:host_lambo_c', 'clip:host_lambo_d', 'clip:host_lambo_e', 'clip:host_toilet_a']);
  const S0 = 3.8; const grp = new THREE.Group(); s.add(grp); grp.rotation.set(16 * Math.PI / 180, -24 * Math.PI / 180, -5 * Math.PI / 180);
  const n = 10; const cards = Array.from({length: n}, (_, k) => { const hinge = new THREE.Group(); const p = mediaPlane(refs[k % refs.length], S0, S0, {r: .25, start: k}); p.position.y = S0 / 2; hinge.add(p);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(S0, S0), M.matte('#d9dbe4')); back.rotation.y = Math.PI; back.position.set(0, S0 / 2, -.01); hinge.add(back); grp.add(hinge); hinge.userData.p = p; return hinge; });
  const tl = titleLines(s, b, {size: .8});
  return (T, lt) => {
    const f = lt / .76; cards.forEach((h, k) => { const d = k - f; let a;
      if (d >= 0) a = 20 + d * 1.5; else if (d <= -1) a = -156 - (-1 - d) * 1.5; else { const q = -d; const e = q < .86 ? (q / .86) ** 2 * (2.2 - 1.2 * q / .86) * 1.035 : 1.035 - .035 * Math.sin((q - .86) / .14 * Math.PI / 2); a = 20 + (-176) * Math.min(1, e); }
      h.rotation.x = -a * Math.PI / 180; h.position.z = -Math.abs(d) * .01; h.visible = d > -6 && d < 6; h.userData.p.userData.set(lt); });
    tl.forEach((m, k) => { pop(m, T, m.userData.t0); m.position.set(2.6, -1.4 - k * 1, 1.8); spin(m, T, .8, .2); });
    setCam([.6, 1.2, 8.6], [.2, .4, 0]);
  };
};

// =============== FOLDER (port of frosted-folder-lookbook): frosted folder opens, prints slide out ===============
SCENES.folder = async (s, b) => {
  setBg(s, b.bg || '#090a08'); const refs = arr(b.medias || b.media || ['clip:host_lambo_b', 'clip:host_lambo_c', 'clip:host_toilet_a', 'clip:host_crowd_kiss']).slice(0, 4);
  const fw = 3.4, fh = fw / .75; const g = new THREE.Group(); s.add(g);
  const back = new THREE.Mesh(new RoundedBoxGeometry(fw, fh, .06, 4, .12), M.gloss('#0b2f3a')); g.add(back);
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(fw * .9, fh * .94), M.matte('#e2ebef')); paper.position.z = .05; g.add(paper);
  const hinge = new THREE.Group(); hinge.position.set(-fw / 2, 0, .12); g.add(hinge);
  const cover2 = new THREE.Mesh(new RoundedBoxGeometry(fw, fh, .04, 4, .12), M.frost('#62c8d4')); cover2.position.x = fw / 2; hinge.add(cover2);
  const lab = cardPlane(fw * .8, fh * .3, 600, (x, w, h) => { txt(x, lat(arr(b.title)[0] || 'FILE 01').toUpperCase(), 0, 60, '56px ' + F2.unb, '#f1fbfc'); txt(x, lat(b.sub || 'SELEBA ARCHIVE').toUpperCase(), 0, 120, '28px ' + F2.mono, 'rgba(223,243,246,.8)'); });
  lab.position.set(fw / 2, fh * .15, .03); hinge.add(lab);
  const prints = refs.map((r, k) => { const p = mediaPlane(r, fw * .62, fw * .62 * 1.36, {start: k}); const fr = new THREE.Mesh(new THREE.PlaneGeometry(fw * .7, fw * .7 * 1.5), M.matte('#f3f7f9')); fr.position.z = -.005; p.add(fr); p.position.z = .08 + k * .01; g.add(p); return p; });
  const tOpen = at(b, b.openAt, 0, 3);
  return (T, lt) => {
    const o = eio((T - tOpen) / .9); hinge.rotation.y = -o * Math.PI * .98; lab.visible = o < .5;
    prints.forEach((p, k) => { p.userData.set(lt); const q = eo((T - tOpen - .7 - k * .18) / .7); const tx = (k - (prints.length - 1) / 2) * fw * .8;
      p.position.set(lerp(fw * .05, tx, q), lerp(0, -.2, q), .08 + k * .01 + q * .3); p.rotation.z = lerp([-2.2, 1.4, -.8, .6][k], [-3, 1.6, -1.4, 2.8][k], q) * Math.PI / 180; });
    g.rotation.x = -.25 + Math.sin(lt * .7) * .05; g.rotation.y = Math.sin(lt * .5) * .12;
    setCam([0, -1.2, 7.4 + (1 - eo((T - tOpen - .5) / 1.5)) * -1.2 + eo((T - tOpen - .5) / 1.5) * 1.6], [0, 0, 0]);
  };
};

// =============== NEON (port of neon-pulse): pulsing neon word ===============
SCENES.neon = async (s, b) => {
  s.background = new THREE.Color(col(b.bg || '#000'));
  const word = lat(arr(b.title)[0] || 'seleba').toLowerCase(); const glow = col(b.color || '#3b8fef');
  return (T, lt) => {
    setCam([0, 0, 10], [0, 0, 0]);
    const x = C2D; x.save(); x.translate(960, 560); x.transform(1.4, 0, -Math.tan(23 * Math.PI / 180), 1, 0, 0);
    let fs = 300; x.font = '900 ' + fs + 'px Unbounded'; while (x.measureText(word).width * 1.4 > 1500) { fs -= 10; x.font = '900 ' + fs + 'px Unbounded'; }
    x.textAlign = 'center'; x.textBaseline = 'middle'; const n = word.length; let cx = -x.measureText(word).width / 2;
    for (let i = 0; i < n; i++) { const ch = word[i]; const cw = x.measureText(ch).width; const d = Math.abs(i - (n - 1) / 2) / n; const w = .5 + .5 * Math.cos(2 * Math.PI * ((T - .687) / 2 - .9 * d));
      x.shadowColor = glow; for (const [bl, a] of [[90 * w, .9], [40 * w, 1], [12, 1]]) { x.shadowBlur = bl; x.fillStyle = `rgba(167,166,167,${a})`; x.fillText(ch, cx + cw / 2, 0); }
      x.shadowBlur = 0; x.fillStyle = w > .5 ? '#cfe2ff' : '#a7a6a7'; x.fillText(ch, cx + cw / 2, 0); cx += cw * .93; }
    x.restore();
    if (b.sub) return `<div style="position:absolute;left:0;right:0;bottom:120px;text-align:center;font:600 34px 'IBM Plex Mono';color:${glow};letter-spacing:6px">${lat(b.sub).toUpperCase()}</div>`;
  };
};

// =============== LED BADGES (port): dot-matrix LED bars scrolling messages ===============
SCENES.led = async (s, b) => {
  setBg(s, b.bg || '#000'); const msgs = arr(b.items || b.title || ['SELEBA', 'NEW DROP', 'ONLINE', '24/7']).map(m => typeof m === 'string' ? m : m.t);
  const cols = ['#ff1f3c', '#2f74ff', '#ffaa22', '#1ff09c', '#bf36ff', '#62f52a'];
  const bars = msgs.map((m, k) => { const L = 3.6 + hash(k) * 1.2, Hh = .75; const g = new THREE.Group(); g.add(new THREE.Mesh(new RoundedBoxGeometry(L + .12, Hh + .12, .13, 4, .1), M.gloss('#2b2c31')));
    // raster message to dot strip
    const cv = document.createElement('canvas'); cv.width = 2000; cv.height = 12; const cx = cv.getContext('2d'); cx.font = '900 11px Arial'; cx.fillStyle = '#fff'; cx.textBaseline = 'bottom';
    const txt2 = lat(m).toUpperCase() + '   •   '; const tw = Math.ceil(cx.measureText(txt2).width * .85); cx.setTransform(.85, 0, 0, 1, 0, 0); cx.fillText(txt2, 0, 11.5); const dat = cx.getImageData(0, 0, tw, 12).data;
    const cols2 = Math.round(L / (Hh / 12) / 1.1); const tex = canvasTex(cols2 * 10, 120, () => {}); const face = new THREE.Mesh(new THREE.PlaneGeometry(L, Hh), new THREE.MeshBasicMaterial({map: tex, toneMapped: false}));
    face.position.z = .07; g.add(face); g.userData = {tex, dat, tw, cols2, c: cols[k % cols.length], k}; s.add(g); return g; });
  const POS = [[-1.2, 2.1, -18], [1.6, 1.2, 11], [.8, .1, 30], [-1.0, -.9, 10], [-.4, -1.9, 2], [1.4, -2.8, 22]];
  return (T, lt) => {
    bars.forEach((g, k) => { const p = POS[k % 6]; g.position.set(p[0], p[1], k * .15); g.rotation.z = -p[2] * Math.PI / 180; g.rotation.y = Math.sin(T * .6 + k) * .1;
      const {tex, dat, tw, cols2, c} = g.userData; const x = tex.userData.ctx; x.fillStyle = '#060607'; x.fillRect(0, 0, cols2 * 10, 120); const off = Math.floor(lt * (9 + k));
      for (let cx2 = 0; cx2 < cols2; cx2++) { const sx = (cx2 + off) % tw; for (let r = 0; r < 12; r++) { const on = dat[(r * tw + sx) * 4 + 3] > 100; x.fillStyle = on ? c : 'rgba(255,255,255,.05)'; if (on) { x.shadowColor = c; x.shadowBlur = 8; } else x.shadowBlur = 0;
        x.beginPath(); x.ellipse(cx2 * 10 + 5, r * 10 + 5, 3.6, 3, .6, 0, Math.PI * 2); x.fill(); } }
      tex.needsUpdate = true; });
    setCam(orbit(9, Math.sin(lt * .4) * .25, Math.sin(lt * .3) * .6), [0, 0, 0]);
  };
};

// =============== STRETCH TEXT (port of rubber-band text): slit-scan wave stretch ===============
SCENES.stretch = async (s, b) => {
  s.background = new THREE.Color(col(b.bg || '#ffffff')); const word = lat(arr(b.title)[0] || 'SELEBA').toUpperCase(); const color = col(b.color || '#111');
  const off = document.createElement('canvas'); const ox = off.getContext('2d'); ox.font = '400 640px Oswald'; const tw = Math.ceil(ox.measureText(word).width) + 20; off.width = tw; off.height = 620; ox.font = '400 640px Oswald'; ox.fillStyle = color; ox.textBaseline = 'alphabetic'; ox.fillText(word, 10, 560);
  const refs = arr(b.medias); const ims = await Promise.all(refs.map(r => img(frameUrl(r, 1))));
  return (T, lt) => {
    setCam([0, 0, 10], [0, 0, 0]); const N = 260, lut = [0]; let cum = 0; const p1 = .4 + lt * 1.15 * (.55 + .4 * Math.sin(lt * .72)), p2 = 1.8 - lt * .68;
    for (let i = 1; i <= N; i++) { const u = (i - .5) / N; const w = Math.pow(.62 * (.5 + .5 * Math.sin(1.35 * 6.283 * u + p1)) + .38 * (.5 + .5 * Math.cos(1.35 * .62 * 6.283 * u + p2)), 4.5); cum += .14 + w * 3.3; lut.push(cum); }
    const top = ims.length ? 120 : 280, vh = ims.length ? 520 : 600, vw = 1800;
    for (let i = 0; i < N; i++) { const x0 = lut[i] / cum * vw + 60, x1 = lut[i + 1] / cum * vw + 60; C2D.drawImage(off, i * tw / N, 0, tw / N, 620, x0, top, x1 - x0 + .5, vh); }
    ims.forEach((im, k) => { const n = ims.length, w = (1800 - (n - 1) * 12) / n; cover(C2D, im, 60 + k * (w + 12), 700, w, w * 9 / 16 > 330 ? 330 : w * 9 / 16); });
  };
};

// =============== SQUASH TEXT (port): letters drop, bounce and squash ===============
SCENES.squash = async (s, b) => {
  setBg(s, b.bg || 'grad:acid'); const lines = arr(b.title || 'SQUASH').map(l => lat(l).toUpperCase()); const color = col(b.color || '#111');
  return (T, lt) => {
    setCam([0, 0, 10], [0, 0, 0]); const x = C2D; const n = lines.length;
    lines.forEach((line, li) => { let fs = 260; x.font = fs + 'px "Archivo Black"'; while (x.measureText(line).width > 1700) { fs -= 10; x.font = fs + 'px "Archivo Black"'; }
      let cx = 960 - x.measureText(line).width / 2; const base = 540 + (li - (n - 1) / 2) * fs * 1.05 + fs * .35;
      [...line].forEach((ch, i) => { const cw = x.measureText(ch).width; const t = (lt - .1 - li * .4 - i * .04) / 1.2; const tt = cl(t);
        // bounce: fall with 3 decaying bounces; squash on contact
        const k2 = tt < .4 ? (tt / .4) ** 2 : tt < .7 ? 1 - .25 * Math.sin((tt - .4) / .3 * Math.PI) : tt < .9 ? 1 - .08 * Math.sin((tt - .7) / .2 * Math.PI) : 1;
        const y = base - (1 - k2) * 420; const contact = Math.max(0, 1 - Math.min(Math.abs(tt - .4), Math.abs(tt - .7)) * 12); const sx = 1 + .5 * contact, sy = 1 - .2 * contact;
        x.save(); x.globalAlpha = cl(t * 4); x.translate(cx + cw / 2, y); x.rotate((hash(i + li * 9) - .5) * .5 * contact); x.scale(sx, sy); x.fillStyle = color; x.textAlign = 'center'; x.fillText(ch, 0, 0); x.restore(); cx += cw; }); });
  };
};

// =============== LIQUID CHROME (port): molten metal background + text ===============
const LIQ = `uniform vec2 uRes;uniform float uTime;uniform vec3 uGlow,uDeep,uGround;varying vec2 v;
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float r=0.,a=.5;for(int i=0;i<4;i++){r+=a*vn(p);p=p*2.02+7.3;a*=.5;}return r;}
float hgt(vec2 p,float t){vec2 q=vec2(fbm(p+vec2(0.,t)),fbm(p+vec2(5.2,1.3)-t));return fbm(p+1.8*q+vec2(.3*t,0.));}
vec3 room(vec3 r){float up=r.y;vec3 c=mix(uGround*1.2,uDeep,smoothstep(-.6,.3,up));c=mix(c,uGlow,smoothstep(.1,.7,r.x*.6+up*.5)*.85);c+=vec3(1.)*exp(-pow((up-.62)/.05,2.))*1.1;c+=vec3(1.)*exp(-pow((r.x+.55)/.04,2.))*smoothstep(-.2,.6,up)*.6;return c;}
void main(){vec2 p=v*vec2(uRes.x/uRes.y,1.)*1.2;float t=uTime*.05;float e=.003;float h0=hgt(p,t),hx=hgt(p+vec2(e,0.),t),hy=hgt(p+vec2(0.,e),t);
vec3 n=normalize(vec3((h0-hx)/e*.55,(h0-hy)/e*.55,1.));vec3 r=reflect(vec3(0.,0.,-1.),n);vec3 c=room(r);c=mix(c*.92,vec3(1.),pow(1.-n.z,2.)*.15);c*=.75+.25*smoothstep(.2,.8,h0);gl_FragColor=vec4(c,1.);}`;
const LIQP = {lilac: ['#b9a6ff', '#2b2f45', '#0b0c10'], gold: ['#ffcf7a', '#4a3410', '#0c0904'], mercury: ['#dfe6ee', '#3a3f46', '#08090b'], pink: ['#ff8cc4', '#4a1030', '#0c0408'], acid: ['#e6ff3a', '#2c3a0a', '#050802']};
SCENES.liquid = async (s, b) => {
  const P = LIQP[b.palette || 'lilac'] || LIQP.lilac; const u = {uRes: {value: new THREE.Vector2(W, H)}, uTime: {value: 0}, uGlow: {value: new THREE.Color(P[0])}, uDeep: {value: new THREE.Color(P[1])}, uGround: {value: new THREE.Color(P[2])}};
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: u, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,.999,1.);}', fragmentShader: LIQ, depthWrite: false}));
  q.frustumCulled = false; q.renderOrder = -1; s.add(q);
  const tl = titleLines(s, b, {size: 1.1, maxW: 10}); const tg = tagSet(s, b, b.tags);
  return (T, lt) => { u.uTime.value = 12 + T * 3;
    tl.forEach((m, k) => { const y = (tl.length - 1) / 2 * 1.4 - k * 1.4; fly(m, T, m.userData.t0, [0, y - 4, 2], [0, y, 0], .5); m.rotation.y = Math.sin(T * .7 + k) * .2; });
    tg.forEach((g, k) => { pop(g, T, g.userData.t0); const p = tagSpots[(k + 2) % 6]; g.position.set(p[0], p[1], p[2]); spin(g, T, 1, .3); });
    camOrbit(b, lt, {r0: 11, r1: 9.4, h0: .4, h1: 0}); };
};

// =============== CASE STACK (port): stack of cards filed like folders, rolling ===============
SCENES.stack = async (s, b) => {
  setBg(s, b.bg || '#ffffff'); const refs = arr(b.medias || b.media || ['clip:host_lambo_b', 'clip:host_lambo_c', 'clip:host_lambo_d', 'clip:host_lambo_e', 'clip:host_toilet_a', 'clip:host_toilet_b', 'clip:host_crowd_kiss', 'clip:host_lambo_monkey']);
  const names = items(b.items); const n = Math.max(8, refs.length); const cw = 4.6, ch = cw * .625;
  const cards = Array.from({length: n}, (_, k) => { const g = new THREE.Group(); const p = mediaPlane(refs[k % refs.length], cw, ch, {r: .06, start: k}); g.add(p); g.userData.p = p; s.add(g); return g; });
  const dur = b.e - b.s;
  return (T, lt) => {
    const roll = lerp(-1, Math.min(n - 3, 4), eio(lt / dur)); let front = 0;
    cards.forEach((g, k) => { let sl = ((k - roll + 1.6) % n + n) % n - 1.6; let y, z, rot; if (sl >= 0) { y = -sl * .15 - sl * sl * .003; z = -sl * .15; rot = Math.min(sl, 1) * 13; } else { y = -sl * .75; z = -sl * .04; rot = 0; }
      if (Math.abs(sl) < .5) front = k; const op = sl < -1 ? Math.max(0, (sl + 1.6) / .6) : sl > 9 ? 0 : 1;
      g.position.set(0, (y * ch) - 1.6, z * ch); g.rotation.x = -rot * Math.PI / 180; g.visible = op > .02; g.userData.p.userData.set(lt); g.userData.p.material.opacity = op; g.renderOrder = 100 - Math.round(sl * 10); });
    setCam([0, 4.2, 11], [0, .2, 0], 0, 34);
    const it = names[front % Math.max(1, names.length)] || {};
    return `<div style="position:absolute;left:60px;top:46%;font:500 28px 'IBM Plex Mono';color:#111;text-transform:uppercase">${front % n + 1}\\${n}<br><span style="font:900 44px Unbounded">${lat(it.t || arr(b.title)[0] || '')}</span></div>
      <div style="position:absolute;right:60px;top:46%;font:900 44px Unbounded;color:#111">${lat(b.right || (n + ' DROPS'))}</div>`;
  };
};

// =============== DESKTOP OS (port): windows open on a fake desktop ===============
SCENES.desktop = async (s, b) => {
  setBg(s, b.bg || 'grad:blue'); const wins = items(b.items || [{t: 'Analytics'}, {t: 'Revenue'}, {t: 'Agents'}]);
  const ims = await Promise.all(wins.map(w => w.media ? img(frameUrl(w.media, 1)) : null));
  const desk = cardPlane(16, 9, 1920, (x, w, h) => { const g = x.createRadialGradient(w / 2, h * .6, 50, w / 2, h * .6, w * .7); g.addColorStop(0, '#9cc0ff'); g.addColorStop(1, '#0d1a3a'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(238,240,244,.85)'; x.fillRect(0, h - 70, w, 70); for (let i = 0; i < 7; i++) { x.fillStyle = `hsl(${200 + i * 30} 90% 60%)`; rr(x, w / 2 - 200 + i * 60, h - 58, 44, 44, 12); x.fill(); }
    txt(x, lat(b.product || 'SELEBA OS'), 40, h - 26, '600 26px ' + F2.mono, '#111'); });
  s.add(desk);
  const ws = wins.map((wi, k, a) => { const c = cardPlane(6.2, 4.2, 1000, (x, w, h) => { x.fillStyle = '#fafafb'; rr(x, 0, 0, w, h, 22); x.fill(); x.fillStyle = '#f1f2f4'; x.fillRect(0, 0, w, 64);
      txt(x, lat(wi.t || ''), 30, 44, '600 30px ' + F2.mono, '#191a1d'); ['#ff5f57', '#febc2e', '#28c840'].forEach((cc, i) => { x.fillStyle = cc; x.beginPath(); x.arc(w - 120 + i * 36, 32, 11, 0, 7); x.fill(); });
      if (ims[k]) cover(x, ims[k], 20, 84, w - 40, h - 104); else { txt(x, lat(wi.big || ''), 40, 260, '120px ' + F2.arch, '#191a1d'); txt(x, lat(wi.sub || ''), 44, 340, '600 34px ' + F2.mono, '#16a34a');
        x.strokeStyle = '#2f74ff'; x.lineWidth = 6; x.beginPath(); for (let i = 0; i < 30; i++) x.lineTo(40 + i * 31, 560 - 120 * hash(i + k * 5) - i * 4); x.stroke(); } });
    c.userData.t0 = at(b, wi.at, k, a.length); s.add(c); return c; });
  return (T, lt) => {
    desk.position.z = -1;
    ws.forEach((c, k) => { const t = eo((T - c.userData.t0) / .3); c.visible = T >= c.userData.t0; c.scale.setScalar(.94 + .06 * t); c.material.opacity = t; c.position.set(-3.5 + k * 2.2, 1.4 - k * .7, k * .05); });
    setCam([Math.sin(lt * .3) * 1.5, -1 + Math.sin(lt * .2), 14], [0, 0, 0]);
  };
};

// =============== FORMAT MORPH (port): media box morphs 9:16 → 16:9 → 1:1 pushing words apart ===============
SCENES.morph = async (s, b) => {
  s.background = new THREE.Color(col(b.bg || '#4e4e50')); const ref = b.media || 'clip:host_lambo_b';
  const lead = lat(b.lead || 'SELE').toUpperCase(), trail = lat(b.trail || 'BA').toUpperCase();
  const ST = [[9 / 16, 4], [16 / 9, -3], [1, 0]]; const mh = 620, mw = 640;
  return async (T, lt) => {
    setCam([0, 0, 10], [0, 0, 0]); const cyc = 2.4, slot = lt / cyc; const i = Math.floor(slot) % 3, j = (i + 1) % 3; const f = slot % 1; const e = f < .45 ? 0 : eio((f - .45) / .55);
    const q = (2 * f < 1) ? 0 : 0; const fit = r => { let w = mw, h = w / r; if (h > mh) { h = mh; w = h * r; } return [w, h]; };
    const [w0, h0] = fit(ST[i][0]), [w1, h1] = fit(ST[j][0]); const w = lerp(w0, w1, e), h = lerp(h0, h1, e), rot = lerp(ST[i][1], ST[j][1], e);
    const fs = 190 * (.6 + .4 * h / mh); const x = C2D; x.font = '500 ' + fs + 'px Oswald'; x.fillStyle = '#fff'; x.textBaseline = 'middle';
    x.textAlign = 'right'; x.fillText(lead, 960 - w / 2 - 20, 540); x.textAlign = 'left'; x.fillText(trail, 960 + w / 2 + 20, 540);
    const im = await img(frameUrl(ref, lt)); x.save(); x.translate(960, 540); x.rotate(rot * Math.PI / 180); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 80; x.shadowOffsetY = 40;
    rr(x, -w / 2, -h / 2, w, h, Math.min(w, h) * .08); x.fillStyle = '#845ec2'; x.fill(); x.shadowColor = 'transparent'; x.clip(); cover(x, im, -w / 2, -h / 2, w, h); x.restore();
  };
};

// =============== KEYBOARD (port): 3D mechanical keyboard typing a word ===============
SCENES.keyboard = async (s, b) => {
  setBg(s, b.bg || '#ffffff'); const word = lat(arr(b.title)[0] || 'SELEBA').toUpperCase(); const U = .5;
  const rows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']; const grp = new THREE.Group(); s.add(grp); const keys = {};
  const chassis = new THREE.Mesh(new RoundedBoxGeometry(U * 11.2, .2, U * 4.6, 4, .06), new THREE.MeshStandardMaterial({color: '#d0d2d7', metalness: .82, roughness: .24})); chassis.position.y = -.12; grp.add(chassis);
  rows.forEach((r, ri) => [...r].forEach((ch, ci) => { const acc = word.includes(ch);
    const tex = canvasTex(256, 256, (x, w, h) => { x.fillStyle = acc ? col(b.color || '#e6511b') : '#f3f4f7'; x.fillRect(0, 0, w, h); x.fillStyle = acc ? '#fff' : '#111215'; x.font = '600 120px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, w / 2, h / 2); });
    const m = new THREE.Mesh(new RoundedBoxGeometry(U * .92, .18, U * .92, 3, .05), [M.matte('#e8e9ec'), M.matte('#e8e9ec'), new THREE.MeshStandardMaterial({map: tex, roughness: .42}), M.matte('#e8e9ec'), M.matte('#e8e9ec'), M.matte('#e8e9ec')]);
    m.position.set((ci - 4.5 + ri * .35) * U, .05, (ri - 1) * U); grp.add(m); keys[ch] = m; }));
  const sp = new THREE.Mesh(new RoundedBoxGeometry(U * 5, .18, U * .92, 3, .05), M.matte('#f3f4f7')); sp.position.set(0, .05, 2 * U); grp.add(sp);
  const n = word.length; const times = [...word].map((_, k) => at(b, undefined, k, n));
  return (T, lt) => {
    [...word].forEach((ch, k) => { const m = keys[ch]; if (!m) return; const d = T - times[k]; m.position.y = .05 - (d > 0 && d < .18 ? .05 * Math.sin(d / .18 * Math.PI) : 0); });
    grp.rotation.y = Math.sin(lt * .3) * .15; setCam(orbit(4.4, Math.sin(lt * .25) * .3, 3.3), [0, 0, .3]);
    const typed = [...word].filter((_, k) => T >= times[k]).join('');
    return `<div style="position:absolute;left:0;right:0;top:90px;text-align:center;font:150px 'Archivo Black';color:${col(b.textColor || '#111')}">${typed}<span style="opacity:${Math.floor(T * 2) % 2}">|</span></div>`;
  };
};

// =============== FISHEYE GRID (port): infinite drifting card grid with edge bulge + RGB split ===============
SCENES.fisheye = async (s, b, setPost) => {
  setBg(s, b.bg || '#ffffff'); setPost({name: 'fisheye'}); const refs = arr(b.medias || b.media || ['clip:host_lambo_b', 'clip:host_lambo_c', 'clip:host_lambo_d', 'clip:host_lambo_e', 'clip:host_toilet_a', 'clip:host_crowd_kiss']);
  const G = 6, cw = 2.4, ch = 3, gx = 3.2, gy = 3.8; const cards = [];
  for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) { const p = mediaPlane(refs[(i * G + j) % refs.length], cw, ch, {r: .16, start: (i + j) * .7}); p.userData.gi = i; p.userData.gj = j; s.add(p); cards.push(p); }
  const tl = titleLines(s, b, {size: .9});
  return (T, lt) => {
    const cx = lt * 1.0, cy = -lt * .5; const sx = gx * G, sy = gy * G;
    cards.forEach(p => { let x = p.userData.gi * gx - cx, y = p.userData.gj * gy - cy; x = ((x + sx / 2) % sx + sx) % sx - sx / 2; y = ((y + sy / 2) % sy + sy) % sy - sy / 2; p.position.set(x, y, 0); p.userData.set(lt); });
    tl.forEach((m, k) => { pop(m, T, m.userData.t0); m.position.set(0, .6 - k * 1.2, 2); spin(m, T, .8, .2); });
    setCam([0, 0, 11], [0, 0, 0], 0, 40);
  };
};

// =============== END: series end card ===============
SCENES.end = async (s, b) => {
  setBg(s, b.bg || 'streaks'); const t1 = T3fit(arr(b.title)[0] || 'SELEBA', 11, {font: 'climate', size: 1.2}); const t2 = arr(b.title)[1] ? T3fit(arr(b.title)[1], 10, {font: 'archivo', size: .8, mat: M.chromeTint('#ffd1ec')}) : null;
  const t3 = T3fit(b.sub || 'TO BE CONTINUED', 8, {font: 'bagel', size: .6, puff: 1, mat: M.puffy(C.acid)}); s.add(t1, t3); t2 && s.add(t2); const st = stars(s, 4);
  return (T, lt) => {
    fly(t1, T, b.s + .1, [0, 6, 2], [0, 1.3, 0], .5); t2 && fly(t2, T, b.s + .35, [0, -6, 2], [0, 0, .3], .5); pop(t3, T, b.s + .9); t3.position.set(0, -1.5, .8);
    [t1, t2, t3].forEach((m, k) => m && (m.rotation.y = Math.sin(T * .6 + k) * .18));
    st.forEach((m, k) => { m.position.set([-5.4, 5.2, -4.6, 4.8][k], [2.5, 2.2, -2.4, -2.6][k], 0); m.rotation.z = T * (1 + k * .25); pop(m, T, b.s + .3 + k * .1); });
    camOrbit(b, lt, {r0: 13, r1: 10});
    const fade = cl((lt - (b.e - b.s - 1)) / 1); if (fade > 0) return `<div style="position:absolute;inset:0;background:#000;opacity:${fade}"></div>`;
  };
};
