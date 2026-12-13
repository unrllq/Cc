/* STUDIO core: deterministic time -> DOM. Every module is a pure function of time t. */
(() => {
  const S = (window.STUDIO = { mods: {}, inst: [], pending: [] });

  // ---------- math ----------
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, p) => a + (b - a) * p;
  const E = {
    lin: p => p,
    out2: p => 1 - (1 - p) ** 2,
    out3: p => 1 - (1 - p) ** 3,
    out4: p => 1 - (1 - p) ** 4,
    outExpo: p => (p >= 1 ? 1 : 1 - 2 ** (-10 * p)),
    in2: p => p * p,
    in3: p => p ** 3,
    inOut2: p => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2),
    inOut3: p => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2),
    inOut4: p => (p < 0.5 ? 8 * p ** 4 : 1 - (-2 * p + 2) ** 4 / 2),
    outBack: p => { const c = 1.9, c3 = c + 1; return 1 + c3 * (p - 1) ** 3 + c * (p - 1) ** 2; },
    spring: p => (p >= 1 ? 1 : 1 - Math.exp(-6.5 * p) * Math.cos(11 * p)),
  };
  const prog = (t, a, d, ease = E.out3) => ease(clamp((t - a) / Math.max(d, 1e-6)));
  const rng = seed => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  Object.assign(S, { clamp, lerp, E, prog, rng });

  // ---------- dom ----------
  S.h = (tag, cls, css, html) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (css) Object.assign(e.style, css);
    if (html != null) e.innerHTML = html;
    return e;
  };
  const COLORS = { ink: 'var(--ink)', paper: 'var(--paper)', acc: 'var(--acc)', alt: 'var(--alt)', dark: 'var(--dark)' };
  S.col = c => (c == null ? null : COLORS[c] || c);
  S.px = v => (typeof v === 'number' ? v + 'px' : v);

  // inline markup: *serif italic*  [marker]  {accent}  <alt>  _outline_
  S.mark = s =>
    String(s)
      .replace(/\*([^*]+)\*/g, '<span class="i-serif">$1</span>')
      .replace(/\[([^\]]+)\]/g, '<span class="mk">$1</span>')
      .replace(/\{([^}]+)\}/g, '<span class="i-acc">$1</span>')
      .replace(/<<([^>]+)>>/g, '<span class="i-alt">$1</span>')
      .replace(/_([^_]+)_/g, '<span class="i-out">$1</span>');

  // ---------- time refs: 12.3 | "w:16" | "w:16e" | "w:16+0.3" ----------
  S.ref = v => {
    if (typeof v !== 'string') return v;
    const m = v.match(/^w:(\d+)(e?)([+-][\d.]+)?$/);
    if (!m) return v;
    const w = S.words[+m[1]];
    if (!w) throw new Error('no word ' + v);
    return (m[2] ? w.t1 : w.t0) + (m[3] ? parseFloat(m[3]) : 0);
  };
  const resolve = o => {
    if (Array.isArray(o)) return o.map(resolve);
    if (o && typeof o === 'object') { const r = {}; for (const k in o) r[k] = resolve(o[k]); return r; }
    return S.ref(o);
  };

  // ---------- media ----------
  S.src = (name, lt = 0, opt = {}) => {
    const m = S.media[name];
    if (!m) throw new Error('no media ' + name);
    if (m.type === 'img') return m.url;
    let i = Math.floor(((opt.t0 || 0) + lt * (opt.speed || 1)) * m.fps);
    i = opt.loop === false ? clamp(i, 0, m.n - 1) : ((i % m.n) + m.n) % m.n;
    return m.url + '/' + String(i + 1).padStart(5, '0') + '.jpg';
  };
  S.setImg = (img, src) => {
    if (img._src === src) return;
    img._src = src;
    img.src = src;
    S.pending.push(img.decode().catch(() => {}));
  };

  // ---------- lifecycle ----------
  S.init = async () => {
    const J = window.__JOB;
    S.tl = J.timeline; S.words = J.words || []; S.media = J.media || {};
    S.fps = S.tl.fps || 30;
    const th = Object.assign({ paper: '#ECEBE6', ink: '#0A0A0A', acc: '#D4FF2A', alt: '#FF4B1F', dark: '#0B0B0C' }, S.tl.theme || {});
    const st = (S.stage = document.getElementById('stage'));
    for (const k in th) st.style.setProperty('--' + k, th[k]);
    const fams = ['800 20px Sans', '600 20px Sans', '500 20px Sans', 'italic 20px Serif', '20px Serif', '20px Anton', '20px "Archivo Black"', '500 20px Mono', '400 20px Mono'];
    await Promise.all(fams.map(f => document.fonts.load(f)));
    await document.fonts.ready;
    const items = resolve(S.tl.items);
    items.forEach((it, i) => {
      const f = S.mods[it.type];
      if (!f) throw new Error('unknown module ' + it.type);
      it.at = it.at ?? 0;
      it.until = it.until ?? S.tl.duration ?? 1e9;
      const wrap = S.h('div', 'item', { zIndex: it.z ?? i, display: 'none' });
      st.appendChild(wrap);
      const inst = f(it, wrap) || {};
      S.inst.push({ it, wrap, inst, on: false });
    });
    await Promise.all(S.inst.map(o => o.inst.ready).filter(Boolean));
    S.ready = true;
    return items.length;
  };

  S.render = async t => {
    S.pending = [];
    S.t = t;
    S.frame = Math.round(t * S.fps);
    for (const o of S.inst) {
      const vis = t >= o.it.at && t < o.it.until;
      if (vis !== o.on) { o.wrap.style.display = vis ? '' : 'none'; o.on = vis; }
      if (vis && o.inst.update) o.inst.update(t, t - o.it.at);
    }
    await Promise.all(S.pending);
    return true;
  };
})();
