/* STUDIO modules, batch 3 (true crime / OSINT) — pure functions of time.
   pinmap (search map that narrows N pins → 1 and dives in) · horn (signal pattern bars) · tape (police tape sweep) */
(() => {
  const S = window.STUDIO, M = S.mods;
  const { clamp, lerp, E, prog, h, col, px } = S;
  const NS = 'http://www.w3.org/2000/svg';
  const sv = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };

  // ======================= pinmap: stylised valley map, pins pop in, stages filter them down =======================
  // {at,until, n:47, pinsAt, pinsDur, seed, bg, stages:[{at, keep, label, zoom}], title, labels:{river,rail}, countX,countY}
  M.pinmap = (it, w) => {
    const W = 1920, H = 1080, R = S.rng(it.seed || 21), n = it.n ?? 47;
    const root = h('div', 'abs', { inset: 0, background: col(it.bg || 'dark') });
    w.appendChild(root);
    const svg = sv('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}` });
    Object.assign(svg.style, { position: 'absolute', inset: 0 });
    root.appendChild(svg);
    const cam = sv('g', {}, svg);
    // river: a meander from upper-left to lower-right
    const riv = [];
    for (let i = 0; i <= 60; i++) {
      const u = i / 60;
      riv.push([lerp(-80, W + 80, u), lerp(170, 930, u) + Math.sin(u * 9.4 + 0.6) * 95 + Math.sin(u * 23) * 18]);
    }
    const path = pts => 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L');
    // terrain contour lines for texture
    for (let k = 0; k < 14; k++) {
      const off = (k - 7) * 62 + (R() - 0.5) * 20;
      sv('path', { d: path(riv.map(([x, y], i) => [x, y + off + Math.sin(i * 0.5 + k) * 8])), fill: 'none', stroke: 'rgba(255,255,255,.045)', 'stroke-width': 1.2 }, cam);
    }
    // roads: random straight-ish lines
    const roads = [];
    for (let k = 0; k < 26; k++) {
      const x0 = R() * W, a = (R() - 0.5) * 1.2 + Math.PI / 2;
      roads.push(sv('line', { x1: x0 - Math.cos(a) * 900, y1: 540 - Math.sin(a) * 900, x2: x0 + Math.cos(a) * 900, y2: 540 + Math.sin(a) * 900,
        stroke: 'rgba(255,255,255,.10)', 'stroke-width': k % 5 === 0 ? 3 : 1.4 }, cam));
    }
    sv('path', { d: path(riv), fill: 'none', stroke: it.riverColor || '#3c6e8f', 'stroke-width': 26, 'stroke-linecap': 'round', opacity: 0.85 }, cam);
    sv('path', { d: path(riv), fill: 'none', stroke: '#5f93b5', 'stroke-width': 6, opacity: 0.6 }, cam);
    // rail: parallel to the river, offset up
    const rail = riv.map(([x, y], i) => [x, y - 120 + Math.sin(i * 0.31) * 30]);
    sv('path', { d: path(rail), fill: 'none', stroke: 'rgba(236,235,230,.55)', 'stroke-width': 5 }, cam);
    sv('path', { d: path(rail), fill: 'none', stroke: col('dark'), 'stroke-width': 2.4, 'stroke-dasharray': '10 12' }, cam);
    const lab = (txt, x, y, rot, c) => { const e = sv('text', { x, y, fill: c, 'font-family': 'Mono', 'font-size': 18, 'letter-spacing': 3, transform: `rotate(${rot} ${x} ${y})` }, cam); e.textContent = txt; };
    lab((it.labels && it.labels.river) || 'GREEN RIVER', 330, 470, 22, '#7fb0d0');
    lab((it.labels && it.labels.rail) || 'FREIGHT LINE', 1180, 452, 30, 'rgba(236,235,230,.6)');
    // pins along the rail
    const pins = [];
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5 + (R() - 0.5) * 0.6) / n, k = clamp(Math.round(u * 60), 0, 60);
      const [x, y] = rail[k];
      const g = sv('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` }, cam);
      sv('line', { x1: -16, y1: -16, x2: 16, y2: 16, stroke: 'rgba(255,255,255,.18)', 'stroke-width': 2 }, g);   // crossing road stub
      const halo = sv('circle', { r: 22, fill: 'none', stroke: col(it.color || 'acc'), 'stroke-width': 3, opacity: 0 }, g);
      const dot = sv('rect', { x: -7, y: -7, width: 14, height: 14, fill: col(it.color || 'acc'), transform: 'rotate(45)' }, g);
      pins.push({ g, dot, halo, x, y, order: R() });
    }
    // nested keep sets: final pin first, then the rest in a seeded order
    const fin = it.final ?? Math.floor(n * 0.64);
    const rank = pins.map((p, i) => i).sort((a, b) => (a === fin ? -1 : b === fin ? 1 : pins[a].order - pins[b].order));
    const rk = new Array(n); rank.forEach((pi, r) => (rk[pi] = r));
    const stages = it.stages || [];
    // count readout + label
    const cnt = h('div', 'abs', { right: px(it.countX ?? 90), top: px(it.countY ?? 70), textAlign: 'right', color: col('paper') });
    const num = h('div', '', { fontFamily: 'Anton', fontSize: '210px', lineHeight: 0.9 });
    const lbl = h('div', '', { fontFamily: 'Mono', fontWeight: 500, fontSize: '24px', letterSpacing: '.1em', textTransform: 'uppercase', marginTop: '14px', color: col(it.labelColor || 'acc') });
    cnt.append(num, lbl); root.appendChild(cnt);
    const title = h('div', 'abs', { left: '90px', top: '80px', fontFamily: 'Mono', fontWeight: 500, fontSize: '24px', letterSpacing: '.12em', color: 'rgba(236,235,230,.7)', textTransform: 'uppercase' }, it.title || '');
    root.appendChild(title);
    return {
      update(t) {
        const pa = it.pinsAt ?? it.at, pd = it.pinsDur ?? 2.2;
        let keep = n, label = it.label0 || 'CROSSINGS', zoom = 1, zp = 0, si = -1;
        stages.forEach((s, i) => { if (t >= s.at) { keep = s.keep; label = s.label || label; si = i; } });
        const st = si >= 0 ? stages[si] : null;
        let shown = 0;
        pins.forEach((p, i) => {
          const a0 = pa + (i / n) * pd, pop = E.outBack(clamp((t - a0) / 0.35));
          const alive = rk[i] < keep;
          // fade the dropped ones over 0.4s after their stage started
          let dim = 1;
          if (!alive) { const dropAt = stages.filter(s => s.keep <= rk[i]).map(s => s.at)[0] ?? 1e9; dim = 1 - 0.85 * clamp((t - dropAt) / 0.4); }
          p.g.setAttribute('opacity', (pop > 0 ? 1 : 0) * dim);
          p.dot.setAttribute('transform', `rotate(45) scale(${Math.max(pop, 0.001) * (alive && keep <= 6 ? 1.5 : 1)})`);
          p.dot.setAttribute('fill', alive || dim > 0.9 ? col(alive && keep <= 6 ? (it.hot || 'alt') : (it.color || 'acc')) : 'rgba(236,235,230,.35)');
          const hp = alive && st && keep <= 6 ? ((t - st.at) * 1.4) % 1 : -1;
          p.halo.setAttribute('opacity', hp >= 0 ? 1 - hp : 0); p.halo.setAttribute('r', 16 + Math.max(hp, 0) * 46);
          if (pop > 0.5 && (alive || dim > 0.9)) shown++;
        });
        num.textContent = Math.min(shown, keep);
        lbl.textContent = label;
        if (st && st.zoom) { zoom = st.zoom; zp = E.inOut3(clamp((t - st.at) / (st.zoomDur ?? 1.6))); }
        const P = pins[fin], z = lerp(1, zoom, zp), cx = lerp(W / 2, P.x, zp), cy = lerp(H / 2, P.y, zp);
        cam.setAttribute('transform', `translate(${W / 2} ${H / 2}) scale(${z}) translate(${-cx} ${-cy})`);
      },
    };
  };

  // ======================= horn: signal pattern (— — · —) lights up segment by segment =======================
  // {at, until, x, y, unit, gap, segs:[{len:'L'|'S', at}], color, label}
  M.horn = (it, w) => {
    const unit = it.unit ?? 120, gap = it.gap ?? 36, hgt = it.height ?? 46;
    const root = h('div', 'abs', { left: px(it.x ?? 160), top: px(it.y ?? 520), display: 'flex', gap: gap + 'px', alignItems: 'center' });
    w.appendChild(root);
    const segs = (it.segs || []).map(s => {
      const len = s.len === 'S' ? unit * 0.5 : unit * 2.2;
      const b = h('div', '', { width: len + 'px', height: hgt + 'px', borderRadius: hgt / 2 + 'px', background: 'rgba(236,235,230,.12)', position: 'relative', overflow: 'hidden' });
      const f = h('div', '', { position: 'absolute', inset: 0, background: col(it.color || 'acc'), transformOrigin: 'left center', transform: 'scaleX(0)' });
      b.appendChild(f); root.appendChild(b);
      return { s, f, d: s.len === 'S' ? 0.35 : 1.1 };
    });
    if (it.label) root.appendChild(h('div', '', { fontFamily: 'Mono', fontWeight: 500, fontSize: '26px', letterSpacing: '.1em', color: 'rgba(236,235,230,.7)', marginLeft: '30px', textTransform: 'uppercase' }, it.label));
    return {
      update(t) {
        for (const g of segs) {
          const p = clamp((t - g.s.at) / g.d);
          g.f.style.transform = `scaleX(${p})`;
          g.f.style.opacity = p > 0 && p < 1 ? 1 : p >= 1 ? 0.9 : 0;
        }
      },
    };
  };

  // ======================= tape: police tape sweeps across the frame =======================
  // {at, until, text, angle, y, color, ink, speed, enterDur, bands:[{angle,y,delay}]}
  M.tape = (it, w) => {
    const bands = it.bands || [{ angle: it.angle ?? -8, y: it.y ?? 540, delay: 0 }];
    const els = bands.map(b => {
      const band = h('div', 'abs', { left: '-400px', width: '2720px', top: px(b.y - 50), height: '100px', background: col(it.color || 'acc'),
        transform: `rotate(${b.angle}deg) translateX(-2800px)`, display: 'flex', alignItems: 'center', overflow: 'hidden', boxShadow: '0 18px 40px rgba(0,0,0,.35)' });
      const txt = h('div', '', { whiteSpace: 'nowrap', fontFamily: 'Anton', fontSize: '62px', letterSpacing: '.06em', color: col(it.ink || 'ink'), willChange: 'transform' },
        Array(14).fill(it.text || 'POLICE LINE  ·  DO NOT CROSS  ·').join('  '));
      band.appendChild(txt); w.appendChild(band);
      return { b, band, txt };
    });
    return {
      update(t, lt) {
        for (const e of els) {
          const p = E.out4(clamp((lt - (e.b.delay || 0)) / (it.enterDur ?? 0.6)));
          let x = lerp(-2800, 0, p);
          if (it.exitAt != null && t > it.exitAt) x += E.in3(clamp((t - it.exitAt) / 0.5)) * 2900;
          e.band.style.transform = `rotate(${e.b.angle}deg) translateX(${x}px)`;
          e.txt.style.transform = `translateX(${-(lt * (it.speed ?? 60)) % 600}px)`;
        }
      },
    };
  };
})();
