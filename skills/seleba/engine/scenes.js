// SELEBA scenes — one style, built only from the reference components:
// format-morph, cloth-works-gallery, helix-ribbon-hero, folding-card-reel, frosted-folder-lookbook, neon-pulse, led-badges,
// rubber-band (kinetic stretch) text, squash-text, liquid-chrome, case-stack-scroll, desktop-os, mechanical-keyboard,
// fisheye card grid, project-workflow cards. Host = Seleba's clips, never cut out.
import {THREE, RoundedBoxGeometry, SCENES, PLAN, W, H, FPS, CAM, C2D, C, col, fgFor, tones, M, cl, lerp, eo, eio, quint, spring, hash, lat, esc,
  img, cover, rr, txt, drawMedia, mediaPlane, cardPlane, canvasTex, frameUrl, aspectOf, setCam, Z_PX, at, wordT, arr, items, rise, pill, mono, frame} from './core.js';

const HOSTS = ['clip:host_lambo_b', 'clip:host_lambo_c', 'clip:host_lambo_d', 'clip:host_lambo_e', 'clip:host_toilet_a', 'clip:host_toilet_b', 'clip:host_crowd_kiss', 'clip:host_lambo_monkey'];
const refsOf = (b, n) => { const r = arr(b.medias || b.media); const base = r.length ? r : HOSTS; return Array.from({length: n || base.length}, (_, k) => base[k % base.length]); };
const dur = b => b.e - b.s;
const bgc = (s, c) => { s.background = new THREE.Color(col(c)); };

// =============== HOST — Seleba full frame, editorial headline rising out of blur ===============
SCENES.host = async (s, b) => {
  bgc(s, C.black); const ref = b.media || HOSTS[0];
  const hp = mediaPlane(ref, 19.2, 10.8, {}); s.add(hp);
  const lines = arr(b.title); const size = b.size || 168;
  return (T, lt) => {
    hp.userData.set(lt + (b.start || 0));
    const push = eio(lt / dur(b)) * .9; setCam([Math.sin(lt * 1.3) * .04, Math.cos(lt * 1.1) * .03, Z_PX - push], [0, 0, 0]);
    const split = eio((lt - (dur(b) - .55)) / .55) * 1400;
    const head = lines.length ? `<div style="position:absolute;left:44px;bottom:84px;font:400 ${size}px Anton;line-height:.95;text-transform:uppercase;color:${C.cream};text-shadow:0 4px 40px rgba(0,0,0,.35)">
      ${lines.map((l, k) => `<div style="transform:translateX(${k % 2 ? -split : split}px);padding-left:${k ? size * .5 : 0}px">${rise(l, T, at(b, arr(b.titleAt)[k], k, Math.max(2, lines.length)))}</div>`).join('')}</div>` : '';
    return head + frame(b, C.cream, {shadow: true, noLinks: true});
  };
};

// =============== MORPH (format-morph) — media box morphs 9:16 → 16:9 → 1:1, words pushed apart ===============
const RAT = r => { const [a, c] = String(r).split(':').map(Number); return a / c || 1; };
SCENES.morph = async (s, b) => {
  const bg = col(b.bg || C.dark); bgc(s, bg); const ref = b.media || HOSTS[0];
  const stages = arr(b.stages || ['9:16', '16:9', '1:1']).map((r, k) => [RAT(r), [4, -3, 0, 2][k % 4]]);
  const lead = lat(b.lead || 'SELE').toUpperCase(), trail = lat(b.trail || 'BA').toUpperCase(); const fg = col(b.color || '#fff');
  const MH = 640, MW = 700; const fit = r => { let w = MW, h = w / r; if (h > MH) { h = MH; w = h * r; } return [w, h]; };
  const cyc = Math.max(1.6, dur(b) / stages.length);
  return async (T, lt) => {
    setCam([0, 0, Z_PX], [0, 0, 0]);
    const slot = lt / cyc, i = Math.floor(slot) % stages.length, j = (i + 1) % stages.length, f = slot % 1; const e = f < .45 ? 0 : quint((f - .45) / .55);
    const [w0, h0] = fit(stages[i][0]), [w1, h1] = fit(stages[j][0]); const w = lerp(w0, w1, e), h = lerp(h0, h1, e), rot = lerp(stages[i][1], stages[j][1], e);
    const lag = eo((T - b.s) / .5); const fs = (b.fontSize || 190) * (.6 + .4 * h / MH);
    const x = C2D; x.font = `500 ${fs}px "Inter Tight"`; x.fillStyle = fg; x.textBaseline = 'middle'; x.globalAlpha = lag;
    x.textAlign = 'right'; x.fillText(lead, 960 - w / 2 - 22, 540); x.textAlign = 'left'; x.fillText(trail, 960 + w / 2 + 22, 540); x.globalAlpha = 1;
    const im = await img(frameUrl(ref, lt + (b.start || 0))); x.save(); x.translate(960, 540); x.rotate(rot * Math.PI / 180); x.scale(lerp(.85, 1, lag), lerp(.85, 1, lag));
    x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 100; x.shadowOffsetY = 40; rr(x, -w / 2, -h / 2, w, h, Math.min(w, h) * .08);
    const g = x.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); g.addColorStop(0, '#ff6b6b'); g.addColorStop(.48, '#845ec2'); g.addColorStop(1, '#4d8dff'); x.fillStyle = g; x.fill();
    x.shadowColor = 'transparent'; x.clip(); cover(x, im, -w / 2, -h / 2, w, h, .5, .4); x.restore();
    return frame(b, fgFor(bg));
  };
};

// =============== CLOTH (cloth-works-gallery) — posters hang as cloth, flap while the row scrolls ===============
SCENES.cloth = async (s, b) => {
  bgc(s, b.bg || C.paper); const list = items(b.items).length ? items(b.items) : refsOf(b, 6).map((m, k) => ({media: m, t: 'Project ' + String(k + 1).padStart(2, '0')}));
  const n = Math.max(7, list.length); const cw = 3.3, ch = cw / .9, pitch = cw * 1.1;
  const TILT = [-3, 4, -2.5, 5.5, -4, 3, -5, 2.5], DROP = [.05, -.05, .09, -.07, .03, .08, -.06, .02];
  const cards = Array.from({length: n}, (_, k) => { const it = list[k % list.length]; const p = mediaPlane(it.media || HOSTS[k % HOSTS.length], cw, ch, {start: k * 1.3, sx: 16, sy: 18});
    p.userData.base = p.geometry.attributes.position.array.slice(); p.userData.it = it; s.add(p); return p; });
  const fg = fgFor(b.bg || C.paper);
  return (T, lt) => {
    setCam([0, 0, Z_PX], [0, 0, 0]);
    const D = dur(b), path = pitch * Math.min(n - 3, 4); const pos = u => path * eio(u); const sc = pos(lt / D); const vel = (pos((lt + .04) / D) - sc) / .04;
    let active = 0, best = 1e9;
    cards.forEach((c, k) => { const x = k * pitch - sc - pitch * 1.2; c.position.set(x, -.9 + DROP[k % 8] * ch, 0); c.rotation.z = -TILT[k % 8] * Math.PI / 180; c.userData.set(lt);
      const appear = eo((T - b.s - .05 - k * .06) / .6); c.position.y -= (1 - appear) * ch * .12; c.material.opacity = appear;
      if (Math.abs(x) < best) { best = Math.abs(x); active = k; }
      const pa = c.geometry.attributes.position, base = c.userData.base; const amp = cl(Math.abs(vel) / 5) * .7;
      for (let i = 0; i < pa.count; i++) { const u = base[i * 3] / cw + .5, v = base[i * 3 + 1] / ch + .5; const e = Math.min(1, .78 * Math.pow(Math.abs(u - .5) * 2, 1.4) + .32 * ((v - .5) * 2) ** 2);
        pa.array[i * 3 + 2] = amp * e * Math.sin(5.4 * u + 2.2 * v - T * 9.5 + k * 1.7) - .18 * vel / 5 * (u - .5) * 2;
        pa.array[i * 3] = base[i * 3] - vel * .02 * e; }
      pa.needsUpdate = true; c.geometry.computeVertexNormals(); });
    const it = cards[active].userData.it;
    return frame(b, fg) + `<div style="position:absolute;left:44px;top:120px;font:800 104px Outfit;line-height:.95;letter-spacing:-.01em;text-transform:uppercase;color:${fg};max-width:11ch">${esc(it.t || '')}</div>
      <div style="position:absolute;right:44px;bottom:86px;width:380px;font:400 19px/1.5 Inter;color:rgba(11,11,11,.6)">${esc(it.desc || b.desc || '')}<div style="margin-top:12px;font:500 13px Inter;letter-spacing:.08em;text-transform:uppercase">${arr(it.tags || b.tags).map(esc).join('&nbsp;&nbsp;&nbsp;')}</div></div>
      <div style="position:absolute;left:0;right:0;bottom:44px;text-align:center">${pill('Index', {bg: C.ink, fg: C.paper, bd: C.ink})}</div>`;
  };
};

// =============== HELIX (helix-ribbon-hero) — name + portrait on a flat field, a ribbon of clips spirals up through it ===============
SCENES.helix = async (s, b) => {
  const bg = col(b.bg || C.accent), fg = col(b.color || fgFor(b.bg || C.accent)); bgc(s, bg);
  const refs = refsOf(b, 12); const per = 7, dTh = Math.PI * 2 / per, R0 = 4.4, segH = R0 * dTh / 1.5, rise0 = segH * 1.34 / per;
  const grp = new THREE.Group(); const screw = new THREE.Group(); grp.add(screw); s.add(grp);
  const segs = refs.map((ref, k) => { const m0 = mediaPlane(ref, 1.5, 1, {start: k * .9}); const g = new THREE.CylinderGeometry(R0, R0, segH, 16, 1, true, k * dTh, dTh * .985);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({map: m0.material.map, side: THREE.DoubleSide, toneMapped: false})); m.position.y = -k * rise0; m.userData = m0.userData; screw.add(m); return m; });
  const lines = arr(b.title || ["Hey, I'm", 'Seleba']); const D = dur(b); const portrait = b.portrait || HOSTS[1];
  return async (T, lt) => {
    setCam([0, 0, Z_PX], [0, 0, 0]);
    const u = cl((lt - .2) / Math.max(1, D - .3));
    grp.position.set(-.6, lerp(-14, 14, eio(u)), -R0); grp.rotation.set(-9 * Math.PI / 180, 0, -17 * Math.PI / 180); screw.rotation.y = -.85 * Math.PI + u * 2.1 * Math.PI;
    segs.forEach((m, k) => { m.userData.set(lt); const a = k * dTh + dTh / 2 + screw.rotation.y; m.material.color.setScalar(.66 + .34 * Math.max(0, Math.cos(a))); });
    const split = eio(cl((u - .08) / .45)) * 1100; const fs = b.size || 230; const x = C2D;
    x.font = `400 ${fs}px Anton`; const l1 = lat(lines[0]).toUpperCase(), l2 = lat(lines[1] || '').toUpperCase(); const w1 = x.measureText(l1).width, w2 = x.measureText(l2).width;
    const pw = fs * .69, ph = fs * .86, gap = fs * .14; const bw = Math.max(w1 + gap + pw, fs * .5 + w2); const left = 960 - bw / 2; const top = 300;
    const intro = eo((T - b.s - .1) / .8);
    x.save(); x.globalAlpha = intro; x.fillStyle = fg; x.textBaseline = 'alphabetic';
    x.fillText(l1, left + split, top + ph); x.fillText(l2, left + fs * .5 - split, top + ph * 2 + fs * .09); x.restore();
    if (intro > 0) { x.save(); x.beginPath(); x.rect(left + w1 + gap + split, top + (1 - intro) * ph, pw, ph * intro); x.clip(); const im = await img(frameUrl(portrait, lt)); cover(x, im, left + w1 + gap + split, top, pw, ph, .5, .3); x.restore(); }
    return frame(b, fg) + `<div style="position:absolute;left:${left}px;top:${top + ph * 2 + fs * .09 + 18}px;transform:translateX(${-split * .3}px);opacity:${1 - cl(u * 4)};font:700 20px 'Inter Tight';letter-spacing:.02em;text-transform:uppercase;color:${fg}">( ${esc(b.count || refs.length + ' clips')} )</div>
      <div style="position:absolute;left:44px;bottom:84px;max-width:620px;font:600 27px/1.22 'Inter Tight';color:${fg};opacity:${1 - cl(u * 3)}">${esc(b.desc || '')}</div>`;
  };
};

// =============== REEL (folding-card-reel) — square cards tip over a hinge, one after another ===============
SCENES.reel = async (s, b) => {
  bgc(s, b.bg || C.fog); const refs = refsOf(b, 8); const S0 = 4.3; const grp = new THREE.Group(); s.add(grp);
  grp.rotation.set(16 * Math.PI / 180, -24 * Math.PI / 180, -5 * Math.PI / 180); grp.position.set(.9, -2.2, 0);
  const POOL = 12; const cards = Array.from({length: POOL}, (_, k) => { const h = new THREE.Group(); const p = mediaPlane(refs[k % refs.length], S0, S0, {r: .3, start: k}); p.position.y = S0 / 2; h.add(p);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(S0, S0), M.basic('#d9dbe4')); back.rotation.y = Math.PI; back.position.set(0, S0 / 2, -.004); h.add(back); h.userData.p = p; grp.add(h); return h; });
  const fall = q => { q = cl(q); if (q < .86) { const k = q / .86; return k * k * (2.2 - 1.2 * k) * 1.035; } return 1.035 - .035 * Math.sin((q - .86) / .14 * Math.PI * .5); };
  const fg = fgFor(b.bg || C.fog);
  return (T, lt) => {
    setCam([0, 0, Z_PX * .82], [0, 0, 0]);
    const f = Math.floor(lt / .76) + cl((lt % .76) / .52);
    cards.forEach((h, k) => { const d = k - f; let a; if (d >= 0) a = 20 + d * 1.5; else if (d <= -1) a = -156 - (-1 - d) * 1.5; else a = 20 + (-176) * Math.min(1, fall(-d));
      h.rotation.x = -a * Math.PI / 180; h.position.z = -Math.abs(d) * .006; h.visible = d > -5 && d < 5; h.userData.p.userData.set(lt); });
    const t = arr(b.title)[0];
    return frame(b, fg) + (t ? `<div style="position:absolute;left:44px;bottom:84px;font:800 120px Outfit;line-height:.92;text-transform:uppercase;color:${fg}">${rise(t, T, at(b, b.titleAt))}</div>` : '');
  };
};

// =============== FOLDER (frosted-folder-lookbook) — translucent folder on a dark table opens, prints slide out ===============
SCENES.folder = async (s, b) => {
  const tint = col(b.tint || C.accent2); s.background = canvasTex(1024, 576, (x, w, h) => { x.fillStyle = C.table; x.fillRect(0, 0, w, h); const g = x.createRadialGradient(w / 2, h * .47, 10, w / 2, h * .47, w * .5); g.addColorStop(0, 'rgba(98,200,212,.16)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  const list = (items(b.items).length ? items(b.items) : refsOf(b, 4).map(m => ({media: m}))).slice(0, 4).map((it, k) => ({media: it.media || HOSTS[k], t: it.t || ['Shell Jacket', 'Dubai Look', 'Toilet Office', 'Fan Club'][k], code: it.code || 'Look 0' + (k + 1), detail: it.detail || ''}));
  const fh = 6.6, fw = fh * .75; const g = new THREE.Group(); s.add(g);
  const back = new THREE.Mesh(new RoundedBoxGeometry(fw, fh, .05, 4, .1), new THREE.MeshStandardMaterial({color: '#0a3440', roughness: .5})); g.add(back);
  [[.05, -.04, .9, .955, -1.6], [.062, .004, .94, .93, 1.1], [.055, .036, .86, .96, -.5]].forEach(([dx, dy, w2, h2, r], k) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(fw * w2, fh * h2), M.matte(k == 2 ? '#d3dfe5' : '#e2ebef')); p.position.set(dx * fw, -dy * fh, .04 + k * .004); p.rotation.z = r * Math.PI / 180; g.add(p); });
  const pw = fw * .62, ph = pw * 1.36;
  const prints = list.map((it, k) => { const grp = new THREE.Group(); const paper = cardPlane(pw, ph, 520, (x, w, h) => { x.fillStyle = '#f3f7f9'; x.fillRect(0, 0, w, h); const m = w * .05;
      txt(x, it.t, m, h - m * 2.2, `600 ${w * .056}px Inter`, '#10242b'); txt(x, it.code.toUpperCase(), w - m, h - m * 2.2, `500 ${w * .044}px "JetBrains Mono"`, '#5d7077', 'right'); txt(x, it.detail, m, h - m * .9, `400 ${w * .048}px Inter`, '#5d7077'); });
    const ph2 = mediaPlane(it.media, pw * .9, ph * .8, {start: k}); ph2.position.set(0, ph * .07, .003); grp.add(paper, ph2); grp.userData.ph = ph2; g.add(grp); return grp; });
  const hinge = new THREE.Group(); hinge.position.set(-fw / 2 + fw * .07, 0, .2); g.add(hinge);
  const cv = new THREE.Mesh(new RoundedBoxGeometry(fw * .93, fh, .03, 4, .1), M.frost(tint)); cv.position.x = fw * .93 / 2; hinge.add(cv);
  const face = cardPlane(fw * .93, fh, 700, (x, w, h) => { const l = w * .135;
    txt(x, (arr(b.title)[0] || 'File 01').toUpperCase(), l, h * .33, `400 ${w * .045}px Inter`, '#f1fbfc'); txt(x, (b.sub || 'Seleba archive').toUpperCase(), l, h * .37, `400 ${w * .027}px Inter`, 'rgba(223,243,246,.86)');
    txt(x, (b.line || 'Dubai · 2026').toUpperCase(), l, h * .405, `400 ${w * .027}px Inter`, 'rgba(223,243,246,.86)'); txt(x, 'HANDLE WITH CARE', l, h * .955, `400 ${w * .024}px Inter`, 'rgba(223,243,246,.8)');
    txt(x, b.wordmark || 'Seleba', w * .9, h * .965, `italic 900 ${w * .11}px Inter`, 'rgba(240,252,255,.9)', 'right'); });
  face.position.set(fw * .93 / 2, 0, .02); hinge.add(face);
  const spine = new THREE.Mesh(new THREE.BoxGeometry(fw * .07, fh, .25), new THREE.MeshPhysicalMaterial({color: '#dff4f6', roughness: .2, transmission: .4, thickness: .2})); spine.position.set(-fw / 2 + fw * .035, 0, .1); g.add(spine);
  const tOpen = at(b, b.openAt, 0, 3);
  return (T, lt) => {
    setCam([0, 0, Z_PX * .92], [0, 0, 0]);
    const o = eio((T - tOpen) / 1.0); hinge.rotation.y = -o * Math.PI * .995; face.visible = o < .5;
    g.position.x = lerp(0, -fw * .12, o); g.rotation.x = -.08 + Math.sin(lt * .6) * .03; g.rotation.y = Math.sin(lt * .45) * .06;
    prints.forEach((p, k) => { p.userData.ph.userData.set(lt); const q = eo((T - tOpen - .8 - (prints.length - 1 - k) * .22) / .8); const tx = (k - (prints.length - 1) / 2) * (pw + .35) + fw * .12;
      p.position.set(lerp(fw * .035, tx, q), lerp(fh * .5 - ph / 2 - fh * .05 - k * .07, -.1, q), .06 + k * .01 + q * .5); p.rotation.z = lerp([-2.2, 1.4, -.8, .6][k], [-3, 1.6, -1.4, 2.8][k], q) * Math.PI / 180; });
    return frame(b, C.cream) + `<div style="position:absolute;left:0;right:0;bottom:84px;text-align:center;font:400 15px Inter;letter-spacing:.3em;text-transform:uppercase;color:rgba(223,243,246,.7)"><span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${tint};box-shadow:0 0 12px ${tint};margin-right:14px;vertical-align:2px"></span>${o > .5 ? 'Close file' : 'Open file'}</div>`;
  };
};

// =============== NEON (neon-pulse) — one word, pulse ripples outward from the centre ===============
SCENES.neon = async (s, b) => {
  bgc(s, b.bg || C.black); const word = lat(arr(b.title)[0] || 'seleba').toLowerCase();
  const NP = {blue: ['#a7a6a7', '#80a6e8', '#3b8fef', '#393bd9', '#1915ac'], pink: ['#b8a6ad', '#ffa6d2', '#ff3fa4', '#d9396b', '#ac1554'], lime: ['#a9ab9f', '#d8ff9a', '#9bef3b', '#5bd939', '#2aac15'], orange: ['#aca59f', '#ffc38a', '#ff8a2a', '#e6511b', '#ac2f15']}; const tn = tones(C.accent); const P = b.palette ? NP[b.palette] : ['#a7a6a7', tn[4], tn[2], tn[1], tn[0]];
  return (T, lt) => {
    setCam([0, 0, Z_PX], [0, 0, 0]);
    const x = C2D; x.save(); x.translate(960, 540); x.transform(1.47, 0, -Math.tan(23 * Math.PI / 180), 1, 0, 0);
    let fs = 320; x.font = `800 ${fs}px Outfit`; while (x.measureText(word).width * 1.47 > 1560) { fs -= 10; x.font = `800 ${fs}px Outfit`; }
    x.textAlign = 'center'; x.textBaseline = 'middle'; const n = word.length; const tot = x.measureText(word).width * .93; let cx = -tot / 2; const intro = eo((T - b.s) / .5);
    for (let i = 0; i < n; i++) { const ch = word[i]; const cw = x.measureText(ch).width; const d = Math.abs(i - (n - 1) / 2) / Math.max(1, n) * 3.2;
      const w = (.5 + .5 * Math.cos(2 * Math.PI * ((T - .687) / 2 - .157 * d))) * intro;
      x.shadowColor = P[4]; x.shadowBlur = 120 * w; x.fillStyle = P[3]; x.fillText(ch, cx + cw / 2, 0);
      x.shadowColor = P[3]; x.shadowBlur = 45 * w; x.fillText(ch, cx + cw / 2, 0);
      x.shadowColor = P[1]; x.shadowBlur = 10 + 8 * w; x.fillStyle = w > .35 ? P[2] : P[0]; x.fillText(ch, cx + cw / 2, 0);
      x.shadowBlur = 0; x.strokeStyle = P[1]; x.globalAlpha = w; x.lineWidth = 3; x.strokeText(ch, cx + cw / 2, 0); x.globalAlpha = 1; cx += cw * .93; }
    x.restore();
    return frame(b, 'rgba(223,233,255,.7)') + (b.sub ? `<div style="position:absolute;left:0;right:0;bottom:150px;text-align:center">${mono(b.sub, {c: P[1], fs: 20})}</div>` : '');
  };
};

// =============== LED (led-badges) — pile of gunmetal LED bars scrolling messages ===============
SCENES.led = async (s, b) => {
  bgc(s, b.bg || C.black); const msgs = items(b.items).map(m => m.t); if (!msgs.length) msgs.push('SELEBA', 'NEW DROP', 'HI', 'ONLINE', 'MADE IN TOILET', '24/7', 'HELLO');
  const tA = tones(C.accent), tB = tones(C.accent2); const COLS = b.multicolor ? ['#ff1f3c', C.accent2, '#ffaa22', '#1ff09c', '#2f6cff', '#bf36ff', '#62f52a'] : [tA[2], tB[2], tA[3], tB[3], tA[2], tB[2], tA[3]];
  const BARS = [[268, 137, -18, 366, 76, 0], [432, 190, 11.5, 358, 75, 1], [392, 287, 30, 326, 66, 0], [277, 369, 10.5, 350, 70, 0], [302, 466, 2, 318, 76, 0], [252, 574, 22, 342, 57, 1], [527, 427, -68.5, 328, 64, 1]];
  const sc = 1.5 / 100; const grp = new THREE.Group(); s.add(grp);
  const bars = BARS.slice(0, Math.max(3, Math.min(7, msgs.length))).map(([x0, y0, a, l, h, inv], k) => { const g = new THREE.Group(); const L = l * sc, Hh = h * sc;
    g.add(new THREE.Mesh(new RoundedBoxGeometry(L + .18, Hh + .18, .2, 4, .1), new THREE.MeshStandardMaterial({color: '#2b2c31', metalness: .7, roughness: .35, envMapIntensity: 1})));
    const cv = document.createElement('canvas'); cv.width = 2400; cv.height = 12; const cx = cv.getContext('2d'); cx.font = '10.5px "Archivo Black"'; cx.fillStyle = '#fff'; cx.textBaseline = 'bottom';
    const t2 = lat(msgs[k % msgs.length]).toUpperCase() + '  ·  '; cx.setTransform(.85, 0, 0, 1, 0, 0); const tw = Math.ceil(cx.measureText(t2).width * .85) + 2; cx.fillText(t2, 0, 11.4);
    const dat = cx.getImageData(0, 0, tw, 12).data; const cols = Math.round(l / (h / 12) / 1.1); const tex = canvasTex(cols * 10, 120, () => {});
    const face = new THREE.Mesh(new THREE.PlaneGeometry(L, Hh), new THREE.MeshBasicMaterial({map: tex, toneMapped: false})); face.position.z = .105; g.add(face);
    g.position.set((x0 - 360) * sc, (360 - y0) * sc, k * .3); g.rotation.z = -a * Math.PI / 180; g.userData = {tex, dat, tw, cols, c: COLS[k], inv, k, v: 7 + hash(k) * 6}; grp.add(g); return g; });
  return (T, lt) => {
    setCam([0, 0, 19], [-.3, -.5, 0]); grp.rotation.x = .045 * Math.sin(lt * .6); grp.rotation.y = .05 * Math.sin(lt * .5); grp.position.y = .06 * Math.sin(lt);
    bars.forEach((g, i) => { const {tex, dat, tw, cols, c, inv, v} = g.userData; const x = tex.userData.ctx; x.fillStyle = '#060607'; x.fillRect(0, 0, cols * 10, 120); const off = lt * v;
      for (let cx = 0; cx < cols; cx++) { const sx = Math.floor(cx + off) % tw; for (let r = 0; r < 12; r++) { let on = dat[(r * tw + sx) * 4 + 3] > 100; if (inv) on = !on;
        x.fillStyle = on ? c : 'rgba(255,255,255,.045)'; x.shadowColor = c; x.shadowBlur = on ? 9 : 0; x.beginPath(); x.ellipse(cx * 10 + 5, r * 10 + 5, 3.8, 2.8, .7, 0, Math.PI * 2); x.fill(); } }
      tex.needsUpdate = true; g.position.z = i * .3 + (eo((T - b.s - i * .06) / .5) - 1) * 3; });
    return frame(b, 'rgba(255,255,255,.75)');
  };
};

// =============== STRETCH (rubber-band / kinetic stretch text) — huge word slit-scanned by a wave, project grid below ===============
SCENES.stretch = async (s, b) => {
  const bg = col(b.bg || C.white), fg = col(b.color || C.ink); bgc(s, bg); const word = lat(arr(b.title)[0] || 'SELEBA').toUpperCase();
  const off = document.createElement('canvas'); const ox = off.getContext('2d'); ox.font = '400 640px Inter'; const tw = Math.ceil(ox.measureText(word).width) + 20; off.width = tw; off.height = 500;
  ox.font = '400 640px Inter'; ox.fillStyle = fg; ox.textBaseline = 'alphabetic'; ox.fillText(word, 10, 470);
  const grid = items(b.items).length ? items(b.items) : refsOf(b, 5).map((m, k) => ({media: m, t: ['Dubai', 'Lambo', 'Toilet', 'Fame', 'Monkey'][k], cat: ['Lifestyle', 'Studio', 'Office', 'Creative', 'Experiment'][k]}));
  const n = Math.min(5, grid.length);
  return async (T, lt) => {
    setCam([0, 0, Z_PX], [0, 0, 0]); const N = 300; const lut = [0]; let cum = 0; const ph1 = .4 + lt * 1.15 * (.55 + .42 * Math.sin(lt * .72)), ph2 = 1.8 - lt * .68;
    for (let i = 1; i <= N; i++) { const u = (i - .5) / N; const w = Math.pow(.62 * (.5 + .5 * Math.sin(1.35 * 6.283 * u + ph1)) + .38 * (.5 + .5 * Math.cos(1.35 * .62 * 6.283 * u + ph2)), 4.9); cum += .06 + w * 3.3; lut.push(cum); }
    const top = 150, vh = 450, vw = W - 48; const intro = eo((T - b.s) / .5);
    for (let i = 0; i < N; i++) { const x0 = lut[i] / cum * vw + 24, x1 = lut[i + 1] / cum * vw + 24; C2D.globalAlpha = intro; C2D.drawImage(off, i * tw / N, 0, tw / N, 500, x0, top, x1 - x0 + .6, vh); }
    C2D.globalAlpha = 1; const cw = (W - 48 - (n - 1) * 10) / n, chh = cw * 9 / 16;
    for (let k = 0; k < n; k++) { const it = grid[k]; const a = eo((T - b.s - .25 - k * .08) / .5); const X = 24 + k * (cw + 10), Y = 640 + (1 - a) * 40; C2D.globalAlpha = a;
      await drawMedia(it.media || HOSTS[k], lt, X, Y, cw, chh, {start: k}); C2D.globalAlpha = a; txt(C2D, (it.t || '').toUpperCase(), X, Y + chh + 26, '600 21px Inter', fg); txt(C2D, (it.cat || '').toUpperCase(), X, Y + chh + 50, '600 21px Inter', 'rgba(0,0,0,.5)'); }
    C2D.globalAlpha = 1;
    return frame(b, fg);
  };
};

// =============== SQUASH (squash-text) — letters drop in, bounce and squash ===============
SCENES.squash = async (s, b) => {
  const bg = col(b.bg || C.white), fg = col(b.color || C.ink); bgc(s, bg); const lines = arr(b.title || 'Squash Text').map(l => lat(l));
  const t0s = lines.map((_, k) => at(b, arr(b.titleAt)[k], k, Math.max(2, lines.length)));
  return (T, lt) => {
    setCam([0, 0, Z_PX], [0, 0, 0]); const x = C2D; const n = lines.length;
    lines.forEach((line, li) => { let fs = b.size || 230; x.font = `800 ${fs}px "Inter Tight"`; while (x.measureText(line).width > 1500) { fs -= 8; x.font = `800 ${fs}px "Inter Tight"`; }
      let cx = 960 - x.measureText(line).width / 2; const base = 540 + (li - (n - 1) / 2) * fs * 1.05 + fs * .36;
      [...line].forEach((ch, i) => { const cw = x.measureText(ch).width; const t = (T - t0s[li] - i * .1 / Math.max(1, line.length)) / 1.5;
        if (t > 0) { const tt = cl(t); const k2 = tt < .36 ? (tt / .36) ** 2 : tt < .64 ? 1 - .22 * Math.sin((tt - .36) / .28 * Math.PI) : tt < .84 ? 1 - .06 * Math.sin((tt - .64) / .2 * Math.PI) : 1;
          const sq = cl((tt - .3) * 2); const sx = 1 + .5 * sq, sy = 1 - .2 * sq;
          x.save(); x.globalAlpha = cl(t / .4); x.translate(cx + cw / 2, base - (1 - k2) * fs * 1.6); x.rotate((hash(i + li * 9) - .5) * .52 * sq); x.scale(sx, sy);
          x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText(ch, 0, 0); x.restore(); }
        cx += cw; }); });
    return frame(b, fg);
  };
};

// =============== LIQUID (liquid-chrome) — molten metal mirrors soft studio lights, headline bottom-left ===============
const LIQ = `uniform vec2 uRes;uniform float uTime,uCols;uniform vec3 uGlow,uDeep,uGround;varying vec2 v;
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float r=0.,a=.5;for(int i=0;i<4;i++){r+=a*vn(p);p=p*2.02+7.3;a*=.5;}return r;}
float hgt(vec2 p,float t){vec2 q=vec2(fbm(p+vec2(0.,t)),fbm(p+vec2(5.2,1.3)-t));return fbm(p+1.8*q+vec2(.3*t,0.));}
vec3 room(vec3 r){float up=r.y;vec3 c=mix(uGround*1.2,uDeep,smoothstep(-.6,.3,up));c=mix(c,uGlow,smoothstep(.1,.7,r.x*.6+up*.5)*.85);c+=vec3(1.)*exp(-pow((up-.62)/.05,2.))*1.1;c+=vec3(1.)*exp(-pow((r.x+.55)/.04,2.))*smoothstep(-.2,.6,up)*.6;return c;}
void main(){vec2 p=v*uRes/uRes.y*(uCols/4.);float t=uTime*.05;float e=.003;float h0=hgt(p,t),hx=hgt(p+vec2(e,0.),t),hy=hgt(p+vec2(0.,e),t);
vec3 n=normalize(vec3((h0-hx)/e*.55,(h0-hy)/e*.55,1.));vec3 r=reflect(vec3(0.,0.,-1.),n);vec3 c=room(r);c=mix(c*.92,vec3(1.),pow(1.-n.z,2.)*.15);c*=.75+.25*smoothstep(.2,.8,h0);gl_FragColor=vec4(c,1.);}`;
const LIQP = {lilac: ['#b9a6ff', '#2b2f45', '#0b0c10'], gold: ['#ffcf7a', '#4a3410', '#0c0904'], mercury: ['#dfe6ee', '#3a3f46', '#08090b'], teal: ['#62c8d4', '#0b2f3a', '#04090b'], red: ['#ff6a5e', '#4a0d0a', '#0c0403']};
SCENES.liquid = async (s, b) => {
  const P = b.palette ? (LIQP[b.palette] || LIQP.lilac) : [C.accent, tones(C.accent)[0], '#07080a']; const u = {uRes: {value: new THREE.Vector2(W, H)}, uTime: {value: 0}, uCols: {value: 4}, uGlow: {value: new THREE.Color(P[0])}, uDeep: {value: new THREE.Color(P[1])}, uGround: {value: new THREE.Color(P[2])}};
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: u, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,.999,1.);}', fragmentShader: LIQ, depthWrite: false}));
  q.frustumCulled = false; s.add(q); const lines = arr(b.title || 'Poured, not painted.');
  return (T, lt) => { u.uTime.value = 12 + T; setCam([0, 0, Z_PX], [0, 0, 0]);
    return `<div style="position:absolute;inset:0;background:linear-gradient(to top,rgba(0,0,0,.7),transparent 50%)"></div>` + frame(b, 'rgba(255,255,255,.85)') +
      `<div style="position:absolute;left:64px;bottom:96px;color:#fff">${mono(b.kicker || 'Vitrine · Foundry', {c: 'rgba(255,255,255,.55)', fs: 18})}
       <div style="margin-top:18px;font:600 110px/1.02 'Inter Tight';letter-spacing:-.035em;max-width:16ch">${lines.map((l, k) => `<div>${rise(l, T, at(b, arr(b.titleAt)[k], k, Math.max(2, lines.length)), {stagger: .02})}</div>`).join('')}</div></div>`; };
};

// =============== STACK (case-stack-scroll) — cases filed like folders in a drawer, rolling ===============
SCENES.stack = async (s, b) => {
  bgc(s, b.bg || C.white); const list = items(b.items).length ? items(b.items) : refsOf(b, 8).map((m, k) => ({media: m, t: ['Dubai', 'Lambo', 'Toilet HQ', 'Fan Club', 'Monkey Inc', 'Startups', 'Media', 'Fintech'][k], cat: ['Lifestyle', 'Startups', 'Office', 'Media', 'Robotics', 'AI', 'Gov tech', 'Fintech'][k]}));
  const n = Math.max(8, list.length); const cw = 8.4, ch = cw * .625;
  const cards = Array.from({length: n}, (_, k) => { const it = list[k % list.length]; const g = new THREE.Group(); const p = mediaPlane(it.media || HOSTS[k % HOSTS.length], cw, ch, {start: k}); p.material.depthTest = false; g.add(p); g.userData = {p, it}; s.add(g); return g; });
  const D = dur(b); const steps = Math.min(n - 2, Math.max(2, Math.round(D / 1.1))); const slotOf = (k, roll) => (((k - roll + 1.6) % n) + n) % n - 1.6;
  return (T, lt) => {
    setCam([0, 1.5, Z_PX * 1.12], [0, .6, 0], 0, 32);
    const roll = -1.4 + (steps + 1.4) * eio(lt / D); let front = 0;
    cards.forEach((g, k) => { const sl = slotOf(k, roll); let y, z, rot; if (sl >= 0) { y = sl * .16 + sl * sl * .004; z = -sl * .15; rot = Math.min(sl, 1) * 13; } else { y = sl * .8; z = -sl * .04; rot = 0; }
      if (Math.abs(sl) < .5) front = k; const back = Math.min(13, n - 1.6); const op = sl < -1 ? Math.max(0, (sl + 1.6) / .6) : sl > back - 1.5 ? Math.max(0, (back - sl) / 1.5) : 1;
      g.position.set(0, y * ch - 1.7, z * ch); g.rotation.x = -rot * Math.PI / 180; g.visible = op > .02; g.userData.p.material.opacity = op; g.userData.p.userData.set(lt);
      g.userData.p.material.color.setScalar(1 - Math.min(.22, Math.max(0, (sl - 3) * .025))); g.userData.p.renderOrder = 1000 - Math.round(sl * 10); });
    const it = cards[front].userData.it; const lift = eio(cl((lt - D * .45) / .4)) * (1 - eio(cl((lt - D * .8) / .3)));
    return frame(b, C.ink) + `<div style="position:absolute;left:44px;top:50%;transform:translateY(-50%);color:${C.ink}"><div>${mono(front % list.length + 1 + '\\' + list.length, {fs: 15})}</div><div style="margin-top:8px;font:500 30px 'Inter Tight';letter-spacing:-.01em">${esc(it.cat || it.t || '')}</div></div>
      <div style="position:absolute;right:44px;top:50%;transform:translateY(-50%);font:500 30px 'Inter Tight';color:${C.ink}">${esc(b.right || list.length + ' projects')}</div>
      <div style="position:absolute;left:44px;bottom:84px;line-height:1.45">${mono(b.tagline || 'Filed by type.', {fs: 15})}<br>${mono(b.tagline2 || 'United by quality.', {fs: 15})}</div>
      <div style="position:absolute;left:${1180 + Math.sin(lt * 1.3) * 60}px;top:${520 + Math.cos(lt) * 30}px;width:110px;height:110px;margin:-55px;border-radius:50%;background:${C.accent2};color:${fgFor(C.accent2)};display:flex;align-items:center;justify-content:center;text-align:center;font:500 13px/1.25 'JetBrains Mono';letter-spacing:.06em;text-transform:uppercase;transform:scale(${lift});box-shadow:0 10px 30px -10px rgba(42,45,244,.7)">${esc(b.cursor || 'View project')}</div>`;
  };
};

// =============== DESKTOP (desktop-os) — a SaaS desktop: windows with analytics, agent chat, revenue, terminal, clips, toasts ===============
// system wallpaper (iOS-like): soft mesh of large blurred colour fields, no shapes; tinted by the episode palette; cached
let WALL = null;
function wallpaper(x, w, h) {
  if (!WALL) { const c = document.createElement('canvas'); c.width = w / 4; c.height = h / 4; const g = c.getContext('2d'); const cw = c.width, chh = c.height;
    const shift = (hex, dh) => { const c = new THREE.Color(hex), o = {}; c.getHSL(o); return '#' + new THREE.Color().setHSL((o.h + dh + 1) % 1, Math.min(1, o.s * 1.05), o.l).getHexString(); };
    const tb = tones(C.accent2), ta = tones(shift(C.accent2, .11)).map((v, i) => i == 1 ? v : v), tc = tones(shift(C.accent2, -.08));
    const base = g.createLinearGradient(0, 0, cw * .3, chh); base.addColorStop(0, tb[1]); base.addColorStop(1, tb[0]); g.fillStyle = base; g.fillRect(0, 0, cw, chh);
    [[.15, .2, .75, tc[3]], [.85, .15, .7, ta[3]], [.75, .9, .8, ta[1]], [.2, .95, .6, tb[2]], [.5, .45, .55, tb[4]]].forEach(([fx, fy, r, cc]) => {
      const gr = g.createRadialGradient(fx * cw, fy * chh, 0, fx * cw, fy * chh, r * cw); gr.addColorStop(0, cc + 'cc'); gr.addColorStop(1, cc + '00'); g.fillStyle = gr; g.fillRect(0, 0, cw, chh); });
    const big = document.createElement('canvas'); big.width = w; big.height = h; const bx = big.getContext('2d'); bx.filter = 'blur(40px) saturate(1.15)'; bx.drawImage(c, -60, -60, w + 120, h + 120); WALL = big; }
  x.drawImage(WALL, 0, 0);
}
function win(x, X, Y, w, h, title, hue, p) { x.save(); x.globalAlpha = p; x.translate(X + w / 2, Y + h / 2); const sc = .94 + .06 * p; x.scale(sc, sc); x.translate(-w / 2, -h / 2 + (1 - p) * 12);
  x.shadowColor = 'rgba(0,0,0,.28)'; x.shadowBlur = 60; x.shadowOffsetY = 24; rr(x, 0, 0, w, h, 12); x.fillStyle = '#fafafb'; x.fill(); x.shadowColor = 'transparent';
  x.save(); rr(x, 0, 0, w, h, 12); x.clip(); x.fillStyle = '#f1f2f4'; x.fillRect(0, 0, w, 52); x.restore();
  const g = x.createLinearGradient(18, 14, 42, 38); g.addColorStop(0, `hsl(${hue} 95% 66%)`); g.addColorStop(1, `hsl(${hue + 28} 85% 40%)`); x.fillStyle = g; rr(x, 18, 15, 22, 22, 6); x.fill();
  txt(x, title, 52, 33, '400 17px "Inter Tight"', '#191a1d'); [[w - 110, '—'], [w - 64, '□'], [w - 20, '×']].forEach(([cx, ch]) => txt(x, ch, cx - 8, 33, '400 17px Inter', '#555'));
  return () => x.restore(); }
SCENES.desktop = async (s, b) => {
  bgc(s, '#000'); const ws = items(b.items).length ? items(b.items) : [{type: 'analytics', t: 'Pulse Analytics'}, {type: 'chat', t: 'Agent Studio', msgs: [{from: 'me', t: 'How is MRR?'}, {from: 'ai', t: 'MRR is $84,230, up 6.2% month over month.'}]}];
  const hues = {analytics: 214, chat: 268, revenue: 152, terminal: 220, media: 336, notes: 24};
  return async (T, lt) => {
    setCam([0, 0, Z_PX], [0, 0, 0]); const x = C2D; if (b.wallpaper !== false && !arr(b.under).length) wallpaper(x, W, H); b._slots = b._slots || {};
    x.fillStyle = 'rgba(238,240,244,.86)'; x.fillRect(0, H - 64, W, 64); x.fillStyle = 'rgba(0,0,0,.08)'; x.fillRect(0, H - 64, W, 1);
    txt(x, PLAN.product || 'Seleba Cloud', 70, H - 36, '500 17px "Inter Tight"', '#191a1d'); txt(x, 'All systems normal', 70, H - 15, '400 15px "Inter Tight"', 'rgba(25,26,29,.62)'); x.fillStyle = '#10b981'; x.beginPath(); x.arc(52, H - 32, 6, 0, 7); x.fill();
    ws.forEach((wi, k) => { const hu = hues[wi.type] || 214; const cx = 820 + k * 62; const g = x.createLinearGradient(cx, H - 52, cx + 40, H - 12); g.addColorStop(0, `hsl(${hu} 95% 66%)`); g.addColorStop(1, `hsl(${hu + 28} 85% 40%)`); x.fillStyle = g; rr(x, cx, H - 52, 40, 40, 10); x.fill();
      if (T >= at(b, wi.at, k, ws.length)) { x.fillStyle = C.accent2; rr(x, cx + 12, H - 7, 16, 4, 2); x.fill(); } });
    txt(x, '9:42', W - 30, H - 36, '400 17px "Inter Tight"', '#191a1d', 'right'); txt(x, '30.11.2026', W - 30, H - 14, '400 15px "Inter Tight"', '#191a1d', 'right');
    const POS = [[150, 90, 1000, 640], [760, 200, 980, 640], [380, 300, 900, 560], [1000, 110, 760, 520]];
    let toast = '';
    for (let k = 0; k < ws.length; k++) { const wi = ws[k]; const t0 = at(b, wi.at, k, ws.length); if (T < t0) continue; const p = eo((T - t0) / .25); const lt2 = T - t0;
      if (wi.type === 'toast') { const q = eo(lt2 / .3); toast += `<div style="position:absolute;right:${24 - (1 - q) * 40}px;bottom:84px;opacity:${q};width:420px;padding:18px;border-radius:12px;background:rgba(246,247,249,.94);box-shadow:0 24px 60px -12px rgba(0,0,0,.28);font:400 17px 'Inter Tight';color:#191a1d">
          <div style="font-size:14px;opacity:.5">${esc(wi.app || 'System')}</div><div style="font-weight:600;margin-top:3px">${esc(wi.t)}</div><div style="opacity:.62;margin-top:3px">${esc(wi.body || '')}</div></div>`; continue; }
      const [X, Y, w, h] = wi.pos || POS[k % 4]; const done = win(x, X, Y, w, h, wi.t || wi.type, hues[wi.type] || 214, p); const ty = 52; b._slots[k] = [X + 2, Y + 54, w - 4, h - 56];
      if (wi.type === 'slot') { x.fillStyle = '#0c0d10'; x.fillRect(2, 54, w - 4, h - 56); done(); continue; }
      if (wi.type === 'analytics') { txt(x, wi.title || 'Overview', 30, ty + 48, '600 28px "Inter Tight"', '#191a1d'); txt(x, wi.sub || 'Last 24 hours · all channels', 30, ty + 74, '400 16px "Inter Tight"', 'rgba(25,26,29,.62)');
        const K = wi.kpis || [['Views', '48.2k', '+12.4%'], ['Fans', '1.2M', '+0.6%'], ['Watch', '4m 12s', '−8s'], ['Haters', '38.1%', '−2.1%']];
        K.forEach(([l, v, d], i) => { const cx = 30 + i * ((w - 60) / K.length); x.strokeStyle = 'rgba(0,0,0,.09)'; x.lineWidth = 1; rr(x, cx, ty + 96, (w - 60) / K.length - 12, 110, 10); x.stroke(); txt(x, l, cx + 16, ty + 124, '400 15px "Inter Tight"', 'rgba(25,26,29,.62)');
          txt(x, v, cx + 16, ty + 160, '600 28px "Inter Tight"', '#191a1d'); txt(x, d, cx + 16, ty + 188, '500 14px "Inter Tight"', /^[−-]/.test(String(d)) ? '#dc2626' : '#16a34a'); });
        const cy = ty + 240, chh = h - cy - 30; x.strokeStyle = 'rgba(0,0,0,.06)'; for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(30, cy + chh * i / 4); x.lineTo(w - 30, cy + chh * i / 4); x.stroke(); }
        const shown = Math.floor(48 * eo(lt2 / 1.2)); x.beginPath(); for (let i = 0; i < shown; i++) x.lineTo(30 + i / 47 * (w - 60), cy + chh * (.85 - .25 * hash(i) - i / 48 * .55)); x.strokeStyle = C.accent2; x.lineWidth = 3; x.stroke(); }
      else if (wi.type === 'revenue') { const v = lerp(+wi.from || 0, +wi.value || 84230, 1 - Math.pow(1 - cl(lt2 / 1.1), 4)); txt(x, wi.label || 'MRR', 30, ty + 50, '400 17px "Inter Tight"', 'rgba(25,26,29,.62)');
        txt(x, (wi.prefix ?? '$') + Math.round(v).toLocaleString('en-US') + (wi.suffix || ''), 30, ty + 120, '600 64px "Inter Tight"', '#191a1d'); txt(x, wi.delta || '+6.2%', 30, ty + 156, '500 20px "Inter Tight"', '#16a34a');
        [42, 46, 45, 51, 55, 58, 61, 63, 68, 72, 79, 84].forEach((bv, i) => { const bh = bv / 84 * (h - ty - 230) * eo((lt2 - i * .03) / .7); x.fillStyle = i == 11 ? C.accent2 : C.accent2 + '59'; rr(x, 30 + i * ((w - 60) / 12), h - 40 - bh, (w - 60) / 12 - 8, Math.max(1, bh), 3); x.fill(); }); }
      else if (wi.type === 'chat') { let yy = ty + 40; items(wi.msgs).forEach((m, i) => { const mt = .3 + i * 1.1; if (lt2 < mt) return; const me = m.from === 'me'; x.font = '400 19px "Inter Tight"';
          let full = lat(m.t); if (!me) full = full.slice(0, Math.floor(full.length * cl((lt2 - mt) / .9))); const words = full.split(' '); const lines = []; let cur = ''; for (const wd of words) { if (x.measureText(cur + ' ' + wd).width > w * .62 && cur) { lines.push(cur); cur = wd; } else cur = cur ? cur + ' ' + wd : wd; } lines.push(cur);
          const bw = Math.max(...lines.map(l => x.measureText(l).width)) + 32, bh = lines.length * 28 + 20; const bx = me ? w - 30 - bw : 30;
          if (me) { x.fillStyle = C.accent2; rr(x, bx, yy, bw, bh, 14); x.fill(); } lines.forEach((l, j) => txt(x, l, bx + 16, yy + 32 + j * 28, '400 19px "Inter Tight"', me ? '#fff' : '#191a1d'));
          yy += bh + 14; }); }
      else if (wi.type === 'terminal') { x.fillStyle = '#0c0d10'; x.fillRect(0, ty, w, h - ty); let yy = ty + 34; let budget = lt2 * 40;
        arr(wi.lines || ['$ help']).forEach(l => { if (budget <= 0) return; const sh = lat(l).slice(0, Math.floor(budget)); budget -= l.length + 6; txt(x, sh, 24, yy, '400 18px "JetBrains Mono"', String(l).startsWith('$') ? '#34d399' : '#d6d9df'); yy += 28; }); }
      else if (wi.type === 'media') { done(); x.save(); x.globalAlpha = p; await drawMedia(wi.media || HOSTS[0], lt2, X + 2, Y + 54, w - 4, h - 56, {start: k}); x.restore(); continue; }
      else if (wi.type === 'notes') { txt(x, wi.title || wi.t, 30, ty + 52, '600 30px "Inter Tight"', '#191a1d'); arr(wi.lines).forEach((l, i) => txt(x, '•  ' + lat(l), 34, ty + 100 + i * 36, '400 20px "Inter Tight"', '#191a1d')); }
      done(); }
    return toast;
  };
};

// =============== KEYBOARD (mechanical-keyboard) — aluminium board types a word; smart display + keystroke chips ===============
SCENES.keyboard = async (s, b) => {
  bgc(s, b.bg || C.white); const word = lat(arr(b.title)[0] || 'SELEBA').toUpperCase(); const U = .228; const acc = col(b.color || C.accent);
  const rowsDef = ['`1234567890-=', 'QWERTYUIOP[]\\', 'ASDFGHJKL;\'', 'ZXCVBNM,./']; const grp = new THREE.Group(); s.add(grp); const keys = {};
  const CW = 16.3 * U, CD = 6.6 * U;
  const chs = new THREE.Mesh(new RoundedBoxGeometry(CW, .06, CD, 6, .03), M.alu()); chs.position.y = -.015; grp.add(chs);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(14.9 * U, .01, 6.05 * U), M.matte('#0c0d10')); plate.position.set(-.55 * U, .016, 0); grp.add(plate);
  const keyTex = (lab, isAcc) => canvasTex(256, 256, (x, w, h) => { x.fillStyle = isAcc ? acc : '#f3f4f7'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(0,0,0,.05)'; x.lineWidth = 10; rr(x, 30, 30, w - 60, h - 60, 50); x.stroke();
    x.fillStyle = isAcc ? '#fff' : '#111215'; x.font = `600 ${lab.length > 2 ? 46 : 84}px Inter`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(lab, w / 2, h / 2); });
  const mk = (lab, x0, z0, wu, isAcc) => { const side = M.plastic(isAcc ? acc : '#e8e9ec'); const m = new THREE.Mesh(new RoundedBoxGeometry(wu * U - .012, .05, U - .012, 3, .014), [side, side, new THREE.MeshStandardMaterial({map: keyTex(lab, isAcc), roughness: .42}), side, side, side]);
    m.position.set(x0, .045, z0); grp.add(m); return m; };
  const ox = -CW / 2 + .07, oz = -CD / 2 + .07 + U / 2;
  mk('esc', ox + .675 * U, oz, 1.35, true); for (let i = 1; i <= 12; i++) mk('F' + i, ox + (1.35 + i - .5) * U, oz, 1, false);
  rowsDef.forEach((r, ri) => { let cx = ox + [0, 1.5, 1.75, 2.25][ri] * U; if (ri) mk(['', 'tab', 'caps', 'shift'][ri], ox + [0, .75, .875, 1.125][ri] * U, oz + (ri + 1) * U, [1, 1.5, 1.75, 2.25][ri], false);
    [...r].forEach(c => { keys[c] = mk(c, cx + U / 2, oz + (ri + 1) * U, 1, false); cx += U; }); });
  keys[' '] = mk('', ox + 9 * U, oz + 5 * U, 6, false); ['←', '↓', '→'].forEach((a, i) => mk(a, ox + (12.5 + i) * U, oz + 5 * U, 1, true)); mk('↑', ox + 13.5 * U, oz + 4 * U, 1, true);
  const disp = canvasTex(360, 1186, () => {}); const dm = new THREE.Mesh(new THREE.PlaneGeometry(.176, .58), new THREE.MeshBasicMaterial({map: disp, toneMapped: false, transparent: true})); dm.rotation.x = -Math.PI / 2; dm.position.set(CW / 2 - .19, .031, .12); grp.add(dm);
  [-.55, -.37].forEach((z, i) => { const km = new THREE.MeshStandardMaterial({color: '#18191c', metalness: .38, roughness: .48}); const kn = new THREE.Mesh(new THREE.CylinderGeometry(.075, .082, .054, 48), km); kn.position.set(CW / 2 - .19, .05, z); grp.add(kn);
    const fin = new THREE.Mesh(new RoundedBoxGeometry(.144, .026, .022, 2, .004), km); fin.position.set(CW / 2 - .19, .088, z); fin.rotation.y = [.75, -.48][i]; grp.add(fin); });
  const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [.01, -.01, -.1], [.02, -.02, -.3], [-.02, -.02, -.6], [.02, -.02, -1.2]].map(p => new THREE.Vector3(...p))), 30, .014, 10), M.plastic(acc));
  cable.position.set(CW / 2 - .19, 0, -CD / 2); grp.add(cable);
  const n = word.length; const times = [...word].map((_, k) => at(b, undefined, k, n));
  return (T, lt) => {
    const down = []; [...word].forEach((c, k) => { const m = keys[c]; if (!m) return; const d = T - times[k]; const pr = d > 0 && d < .2; if (pr) down.push(c); m.position.y = .045 - (pr ? .006 * Math.sin(d / .2 * Math.PI) : 0); });
    const typed = [...word].filter((_, k) => T >= times[k]).join('');
    const x = disp.userData.ctx, w = 360, h = 1186; x.clearRect(0, 0, w, h); x.fillStyle = '#08090b'; rr(x, 0, 0, w, h, 94); x.fill(); x.save(); rr(x, 18, 18, w - 36, h - 36, 80); x.clip();
    const g = x.createLinearGradient(0, 18, 0, h); [[0, '#e65500'], [.26, '#f18610'], [.6, '#f9c858'], [.88, '#fdf2d4'], [1, '#fff']].forEach(([o, c]) => g.addColorStop(o, c)); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = '#050608'; rr(x, 40, 40, w - 80, 182, 56); x.fill(); x.strokeStyle = 'rgba(255,106,0,.85)'; x.lineWidth = 2; x.stroke();
    x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = '700 46px Inter'; x.fillText(typed.slice(-8) || ' ', w / 2, 120); x.fillStyle = C.lime; x.font = '600 24px Inter'; x.fillText(lat(b.sub || 'SERENITY').toUpperCase(), w / 2, 178); x.restore(); disp.needsUpdate = true;
    grp.rotation.y = Math.sin(lt * .3) * .06; setCam([Math.sin(lt * .25) * .3, 5.6, 1.1 + Math.sin(lt * .2) * .12], [0, 0, .1], 0, 26);
    const chips = down.length ? down.map(c => `<span style="display:inline-flex;align-items:center;justify-content:center;height:46px;min-width:46px;padding:0 14px;background:${acc};color:#fff;border-radius:9px;font:600 19px Inter;box-shadow:0 3px 0 rgba(0,0,0,.2),0 3px 8px rgba(0,0,0,.06)">${esc(c)}</span>`).join('') : `<span style="font:400 20px Inter;color:#a1a1aa">${T < times[0] ? 'Press any key' : ''}</span>`;
    return frame(b, C.ink) + `<div style="position:absolute;left:0;right:0;top:118px;display:flex;justify-content:center;gap:9px">${chips}</div>`;
  };
};

// =============== FISHEYE (fisheye chromatic card grid) — endless drifting grid of rounded cards, bulge + RGB split at the edges ===============
SCENES.fisheye = async (s, b, setPost) => {
  bgc(s, b.bg || C.white); setPost({name: 'fisheye'}); const refs = refsOf(b, 8);
  const G = 6, cw = 2.6, ch = 3.25, gx = 3.47, gy = 4.12; const cards = [];
  for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) { const p = mediaPlane(refs[(i * G + j) % refs.length], cw, ch, {r: .17, start: (i + j) * .7}); p.userData.gi = i; p.userData.gj = j; s.add(p); cards.push(p); }
  const fg = fgFor(b.bg || C.white); const t = arr(b.title)[0];
  return (T, lt) => {
    const cx = lt * 1.2, cy = -lt * .6; const sx = gx * G, sy = gy * G;
    cards.forEach(p => { let x = p.userData.gi * gx - cx, y = p.userData.gj * gy - cy; x = ((x + sx / 2) % sx + sx) % sx - sx / 2; y = ((y + sy / 2) % sy + sy) % sy - sy / 2; p.position.set(x, y, 0); p.userData.set(lt); });
    setCam([0, 0, Z_PX * .92], [0, 0, 0]);
    return frame(b, fg) + (t ? `<div style="position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);text-align:center">${pill(t, {h: 74, px: 40, fs: 34, bg: C.ink, fg: C.white, bd: C.ink})}</div>` : '');
  };
};

// =============== WORKFLOW (project-workflow cards) — client → task → notes → subtasks → roles, cards pop in (no connector lines) ===============
SCENES.workflow = async (s, b) => {
  bgc(s, b.bg || '#ffffff'); const nodes = items(b.items).length ? items(b.items) : [{kind: 'client', t: 'Seleba Inc', sub: 'Onboarded: 25 Jun'}, {kind: 'task', t: 'Task: World Domination'}, {kind: 'notes', t: 'Client Notes', sub: 'Updated: Today'},
    {kind: 'subtask', t: 'Subtask 1: Buy Lambo'}, {kind: 'role', t: 'Project Manager', sub: 'Managing chaos'}, {kind: 'role', t: 'UX Designer', sub: 'Designing vibes'}];
  const LAY = {client: [960, 200, 620, 104], task: [960, 400, 540, 230], notes: [1490, 380, 520, 104], subtask: [470, 720, 520, 210], role: [1390, 640, 520, 190]};
  const ICON = ['#3F0E40', '#ffffff', '#18181B', '#0088FF', '#F46B6B'];
  const avatar = (x, X, Y, r, hue) => { x.save(); x.beginPath(); x.arc(X, Y, r, 0, 7); x.fillStyle = `hsl(${hue} 70% 90%)`; x.fill(); x.clip(); x.fillStyle = `hsl(${hue} 40% 70%)`; x.beginPath(); x.arc(X, Y - r * .1, r * .36, 0, 7); x.fill(); x.fillStyle = `hsl(${hue} 30% 35%)`; x.beginPath(); x.arc(X, Y + r * .95, r * .62, Math.PI, 0); x.fill(); x.restore(); };
  return (T, lt) => {
    setCam([0, 0, Z_PX], [0, 0, 0]); const x = C2D; x.fillStyle = 'rgba(148,163,184,.3)'; const ox = (lt * 6) % 40; for (let gx = -40; gx < W + 40; gx += 40) for (let gy = 0; gy < H; gy += 40) { x.beginPath(); x.arc(gx + ox, gy, 2.4, 0, 7); x.fill(); }
    const cnt = {}; nodes.forEach((nd, k) => { const kind = nd.kind || 'task'; cnt[kind] = cnt[kind] || 0; const base = LAY[kind] || LAY.task; const [cx, cy, w, h] = [base[0], base[1] + cnt[kind] * (base[3] + 28), base[2], base[3]]; cnt[kind]++;
      const t0 = at(b, nd.at, k, nodes.length); if (T < t0) return; const p = spring((T - t0) / .7); const rot = kind === 'subtask' ? 5.5 : 0;
      x.save(); x.translate(cx, cy); x.rotate(rot * Math.PI / 180); x.scale(.9 + .1 * p, .9 + .1 * p); x.globalAlpha = cl((T - t0) / .2); x.translate(-w / 2, -h / 2);
      x.shadowColor = 'rgba(15,23,42,.1)'; x.shadowBlur = 40; x.shadowOffsetY = 18; rr(x, 0, 0, w, h, 26); x.fillStyle = '#fff'; x.fill(); x.shadowColor = 'transparent'; x.strokeStyle = 'rgba(226,232,240,.9)'; x.lineWidth = 2; x.stroke();
      if (kind === 'client') { txt(x, 'Client:', 30, h / 2 + 8, '500 22px "Inter Tight"', '#94a3b8'); const g = x.createLinearGradient(110, 30, 150, 70); g.addColorStop(0, '#6D73F5'); g.addColorStop(1, '#4F46E5'); x.fillStyle = g; rr(x, 112, h / 2 - 20, 40, 40, 11); x.fill();
        txt(x, nd.t, 166, h / 2 + 10, '600 26px "Inter Tight"', '#18181b'); txt(x, nd.sub || '', w - 28, h / 2 + 8, '500 18px "Inter Tight"', '#94a3b8', 'right'); }
      else if (kind === 'notes') { x.fillStyle = '#C7CCD6'; rr(x, 26, h / 2 - 20, 40, 40, 11); x.fill(); txt(x, nd.t, 82, h / 2 + 9, '600 24px "Inter Tight"', '#18181b'); txt(x, nd.sub || '', w - 26, h / 2 + 8, '500 18px "Inter Tight"', '#94a3b8', 'right'); }
      else { if (kind === 'role') { avatar(x, 62, 66, 36, 30 + k * 60); txt(x, nd.t, 116, 58, '600 26px "Inter Tight"', '#18181b'); txt(x, nd.sub || '', 116, 90, '500 19px "Inter Tight"', '#94a3b8'); }
        else { txt(x, nd.t, 30, 54, '600 26px "Inter Tight"', '#18181b'); txt(x, nd.sub || 'Assigned to', 30, 94, '500 19px "Inter Tight"', '#94a3b8'); for (let a = 0; a < 3; a++) avatar(x, 160 + a * 40, 87, 17, 30 + a * 110); }
        x.fillStyle = '#FEF7DF'; rr(x, 30, h - 70, 130, 42, 11); x.fill(); txt(x, 'Tech-Stack', 46, h - 42, '600 18px "Inter Tight"', '#C4921E'); ICON.forEach((c, i) => { x.fillStyle = c; rr(x, 174 + i * 50, h - 70, 42, 42, 11); x.fill(); if (c === '#ffffff') { x.strokeStyle = '#e2e8f0'; x.stroke(); } }); }
      x.restore(); });
    return frame(b, C.ink);
  };
};

// =============== END — flat red field, name rises out of blur and splits, ( TO BE CONTINUED ) ===============
SCENES.end = async (s, b) => {
  const bg = col(b.bg || C.accent), fg = col(b.color || fgFor(b.bg || C.accent)); bgc(s, bg); const lines = arr(b.title || ['Seleba', 'Ep 001']);
  return (T, lt) => { setCam([0, 0, Z_PX], [0, 0, 0]); const D = dur(b); const split = eio((lt - (D - 1.4)) / .9) * 1500; const fade = cl((lt - (D - .7)) / .7);
    return frame(b, fg) + `<div style="position:absolute;left:0;right:0;top:50%;transform:translateY(-55%);text-align:center;font:400 ${b.size || 250}px/.95 Anton;text-transform:uppercase;color:${fg}">
      ${lines.map((l, k) => `<div style="transform:translateX(${k % 2 ? -split : split}px)">${rise(l, T, b.s + .15 + k * .3)}</div>`).join('')}</div>
      <div style="position:absolute;left:0;right:0;bottom:120px;text-align:center;opacity:${eo((T - b.s - 1) / .6)}">${mono('( ' + (b.sub || 'To be continued') + ' )', {fs: 22, c: fg, w: 700})}</div>
      <div style="position:absolute;inset:0;background:#000;opacity:${fade}"></div>`; };
};
