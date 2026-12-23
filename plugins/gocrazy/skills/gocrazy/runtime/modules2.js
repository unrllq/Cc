/* STUDIO modules, batch 2 — ported from Sergey's 21st bookmarks, rewritten as pure functions of time.
   zoom (Zoom Through 48589) · deal (Card Deal 48237) · ring (Halo Ring 47133) · printer (Thermal Printer 46917)
   coin (Minted Coin 45656) · aperture (Aperture Scroll 48978) · dots (Dot Tiles 44768) */
(() => {
  const S = window.STUDIO, M = S.mods;
  const { clamp, lerp, E, prog, h, col, px } = S;
  const smooth = t => t * t * (3 - 2 * t);
  const media = (name, cls = 'cover') => { const i = h('img', cls); i._m = name; return i; };
  const feed = (img, lt, opt) => img._m && S.setImg(img, S.src(img._m, lt, opt || {}));

  // ======================= zoom: fly through a headline into the hero frame =======================
  // {hero, photos:[], headline, at, flyAt, dur, size, color, t0}
  M.zoom = (it, w) => {
    const W = 1920, H = 1080, P = 1000, START = P - P / 0.2, QMAX = 2;
    const SL = Array.from({ length: 12 }, (_, i) => {
      const d = 0.12 + i * 0.054, reach = -START / P;
      const r = Math.max(0.17, (0.6 * (1 + reach * 0.05)) / (1 + reach * d)), a = i * 2.39996 + 0.6;
      return { x: Math.cos(a) * r, y: Math.sin(a) * r * 0.9, s: 0.12 - i * 0.0045, d };
    });
    const hero = h('div', 'abs', { left: '50%', top: '50%', width: W + 'px', height: H + 'px', overflow: 'hidden' });
    const himg = media(it.hero); hero.appendChild(himg); w.appendChild(hero);
    const F = (it.photos || []).slice(0, 12).map((m, i) => {
      const s = SL[i], grow = (P - START * s.d) / P;
      const e = h('div', 'abs', { left: '50%', top: '50%', width: s.s * W * grow * QMAX + 'px', aspectRatio: '4/5', overflow: 'hidden',
        borderRadius: 10 * grow * QMAX + 'px', zIndex: 20 - i });
      const img = media(m); e.appendChild(img); w.appendChild(e);
      return { e, img, s };
    });
    // split into words, carrying *serif* / {acc} spans across word boundaries
    let open = '';
    const parts = (it.headline || '').split(' ').map(wd => {
      let o = open + wd;
      for (const [a, b] of [['*', '*'], ['{', '}']]) {
        const n = (o.split(a).length - 1) + (a === b ? 0 : o.split(b).length - 1);
        if (a === b ? n % 2 === 1 : o.lastIndexOf(a) > o.lastIndexOf(b)) { o += b; open = a; } else if (open === a && o.endsWith(b)) open = '';
      }
      return o;
    });
    const title = h('div', 'abs', { left: '50%', top: '50%', zIndex: 30, whiteSpace: 'nowrap', fontWeight: 800, letterSpacing: '-.05em',
      fontSize: px(it.size || 150), lineHeight: .9, color: col(it.color || 'ink'), textTransform: 'uppercase' });
    const WS = parts.map(p => { const s = h('span', '', { display: 'inline-block' }, S.mark(p) + '&nbsp;'); title.appendChild(s); return s; });
    w.appendChild(title);
    const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
    return {
      update(t, lt) {
        const fp = clamp((t - (it.flyAt ?? it.at + 1.6)) / (it.dur ?? 2.4));
        const move = -START * (fp * 0.6 + ease(fp) * 0.4);
        const heroIn = E.out4(clamp(lt / 1.4));
        const hz = START + move - (1 - heroIn) * P * 4, hs = P / (P - hz);
        const rad = 10 * clamp((1 - hs) / 0.15);
        hero.style.transform = `translate(-50%,-50%) scale(${hs})`;
        hero.style.borderRadius = rad / hs + 'px';
        hero.style.opacity = clamp(heroIn * 3);
        feed(himg, lt, it);
        const z0 = -260, tz = z0 + move, near = P / Math.max(1, P - tz);
        const lift = -H * 0.27 * ((P - z0) / P) * near;
        title.style.transform = `translate(-50%, calc(-50% + ${lift}px)) scale(${near})`;
        title.style.opacity = 1 - clamp((tz - P * 0.15) / (P * 0.45));
        const spread = (near - P / (P - z0)) * W * 0.16;
        WS.forEach((n, i) => {
          const side = parts.length === 1 ? 0 : (i / (parts.length - 1)) * 2 - 1;
          const rise = 1 - E.out4(clamp((lt - 0.5 - i * 0.09) / 1.0));
          n.style.transform = `translate(${side * spread}px, ${rise * 0.6}em)`;
          n.style.opacity = clamp(1 - rise * 1.4);
        });
        F.forEach((o, i) => {
          const { s } = o, sz = START * s.d;
          const arrive = E.out4(clamp((lt - 0.2 - i * 0.07) / 1.5)), back = (1 - arrive) * P * 1.5;
          const z = sz + move - back, grow = (P - sz) / P, q = P / (P - Math.min(z, P * 0.95));
          const drift = Math.sin(t * 0.5 + i * 1.7) * 6;
          o.e.style.transform = `translate(-50%,-50%) translate(${s.x * W * grow * q}px, ${(s.y * H * grow + drift * grow) * q}px) scale(${q / QMAX})`;
          const fog = clamp((z + back + P * 1.35) / (P * 0.5)) * clamp(arrive * 4);
          o.e.style.opacity = fog * (1 - clamp((z - P * 0.25) / (P * 0.3)));
          o.e.style.visibility = z > P * 0.55 || fog === 0 ? 'hidden' : '';
          feed(o.img, lt);
        });
      },
    };
  };

  // ======================= deal: cards rise from lower corners, untwist, land in a grid =======================
  // {cards:[{media,cap}|{title,text}], cols, at, step, flight, aspect, gap, tint, tintInk, y0, maxW}
  M.deal = (it, w) => {
    const W = 1920, H = 1080, n = it.cards.length, cols = Math.min(it.cols || 3, n), rows = Math.ceil(n / cols);
    const gap = it.gap ?? 22, aspect = it.aspect ?? 0.62, head = it.headroom ?? 0.14, foot = it.footroom ?? 0.1;
    const availW = Math.min(W * 0.9, it.maxW || 1500), availH = H * (1 - head - foot);
    const cw = Math.min((availW - gap * (cols - 1)) / cols, (availH - gap * (rows - 1)) / rows / aspect), ch = cw * aspect;
    const totW = cols * cw + (cols - 1) * gap, totH = rows * ch + (rows - 1) * gap;
    const top = H * head + Math.max(0, (availH - totH) / 2) - H / 2;
    const stage = h('div', 'abs', { left: '50%', top: '50%', width: 0, height: 0, transformStyle: 'preserve-3d' });
    const pane = h('div', 'abs', { inset: 0, perspective: '2100px' });
    pane.appendChild(stage); w.appendChild(pane);
    const C = it.cards.map((c, i) => {
      const r = Math.floor(i / cols), k = i % cols;
      const g = { x: -totW / 2 + k * (cw + gap) + cw / 2, y: top + r * (ch + gap) + ch / 2 };
      const side = k < cols / 2 ? -1 : 1;
      const e = h('div', 'abs', { left: -cw / 2 + 'px', top: -ch / 2 + 'px', width: cw + 'px', height: ch + 'px', borderRadius: px(it.radius ?? 18),
        overflow: 'hidden', background: col(c.bg || 'paper'), color: col(c.color || 'ink'), boxShadow: '0 30px 60px -30px rgba(0,0,0,.45)' });
      let img;
      if (c.media) { img = media(c.media); e.appendChild(img); }
      else e.innerHTML = `<div style="position:absolute;inset:0;padding:${cw * 0.06}px;display:flex;flex-direction:column;justify-content:space-between">
          <div style="font-weight:800;letter-spacing:-.04em;font-size:${cw * 0.11}px;line-height:.95;text-transform:uppercase">${S.mark(c.title || '')}</div>
          <div style="font-family:Mono;font-size:${Math.max(15, cw * 0.038)}px;letter-spacing:.06em;text-transform:uppercase;opacity:.65;max-width:75%">${c.text || ''}</div></div>`;
      if (c.cap) e.appendChild(h('div', 'cap', { left: '16px', bottom: '14px', color: '#fff', textShadow: '0 1px 8px rgba(0,0,0,.6)' }, c.cap));
      const tint = h('div', 'abs', { inset: 0, background: col(it.tint || 'acc') });
      const shade = h('div', 'abs', { inset: 0, background: '#000' });
      e.appendChild(tint); e.appendChild(shade);
      stage.appendChild(e);
      return { e, img, tint, shade, g, side };
    });
    const step = it.step ?? 0.32, flight = it.flight ?? 1.0;
    return {
      update(t, lt) {
        C.forEach((o, i) => {
          const run = (t - it.at - i * step) / flight, tt = clamp(run);
          const e = 1 - (1 - tt) ** 1.45, u = 1 - e, s = o.side;
          const from = { x: o.g.x + s * W * 0.2, y: H / 2 + ch * 0.75 + H * 0.08 }, via = { x: o.g.x + s * W * 0.03, y: o.g.y + H * 0.3 };
          const x = u * u * from.x + 2 * u * e * via.x + e * e * o.g.x, y = u * u * from.y + 2 * u * e * via.y + e * e * o.g.y;
          const z = Math.sin(Math.PI * tt) * 140, v = (1 - tt) ** 1.5;
          const rx = 28 * v, ry = -s * 62 * v ** 1.3, rz = -s * 58 * v ** 1.2;
          o.e.style.transform = `translate3d(${x}px,${y}px,${z}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg)`;
          o.e.style.visibility = tt <= 0 ? 'hidden' : 'visible';
          const face = Math.cos(ry * Math.PI / 180) * Math.cos(rx * Math.PI / 180);
          o.shade.style.opacity = 0.35 * (1 - face * face);
          o.tint.style.opacity = smooth(clamp(tt / 0.55)) * (1 - smooth(clamp((run - 0.95) / 0.4)));
          if (o.img) feed(o.img, lt);
        });
      },
    };
  };

  // ======================= ring: cards assemble into a 3D ring, spin, camera dives in =======================
  // {cards:[media], at, R, cw, ch, tilt, spin(deg/s), diveAt, diveDur}
  M.ring = (it, w) => {
    const n = it.cards.length, R = it.R ?? 900, cw = it.cw ?? 300, ch = it.ch ?? 400;
    const pane = h('div', 'abs', { inset: 0, perspective: '1500px', perspectiveOrigin: '50% 45%' });
    const cam = h('div', 'abs', { left: '50%', top: '50%', width: 0, height: 0, transformStyle: 'preserve-3d' });
    const grp = h('div', 'abs', { left: 0, top: 0, transformStyle: 'preserve-3d' });
    cam.appendChild(grp); pane.appendChild(cam); w.appendChild(pane);
    const C = it.cards.map((m, i) => {
      const e = h('div', 'abs', { left: -cw / 2 + 'px', top: -ch / 2 + 'px', width: cw + 'px', height: ch + 'px', borderRadius: '14px', overflow: 'hidden', background: '#111' });
      const img = media(m); e.appendChild(img); grp.appendChild(e);
      return { e, img, a: (i / n) * 360 };
    });
    return {
      update(t, lt) {
        const asm = E.inOut4(clamp(lt / 1.3));
        const dv = it.diveAt != null ? E.inOut4(clamp((t - it.diveAt) / (it.diveDur ?? 1.2))) : 0;
        const ang = (it.spin ?? 14) * lt + (1 - asm) * -120;
        cam.style.transform = `translateZ(${lerp(-R * 1.2, R * 0.95, dv)}px) rotateX(${lerp(it.tilt ?? -12, 0, dv)}deg)`;
        grp.style.transform = `rotateY(${ang}deg)`;
        C.forEach((o, i) => {
          const r = lerp(R * 2.4, R, asm), del = clamp(asm * 1.6 - i / n * 0.6);
          o.e.style.transform = `rotateY(${o.a}deg) translateZ(${r}px) translateY(${(1 - del) * 400}px)`;
          o.e.style.opacity = del;
          feed(o.img, lt);
        });
      },
    };
  };

  // ======================= printer: thermal receipt prints line by line, then tears =======================
  // {x,y,w,title,lines:[{at,l,r,big,rule}],tearAt,paper}
  M.printer = (it, w) => {
    const W = it.w ?? 560, x = it.x ?? 680, y = it.y ?? 120;
    const body = h('div', 'abs', { left: x - 40 + 'px', top: y + 'px', width: W + 80 + 'px', height: '120px', borderRadius: '26px', zIndex: 3,
      background: 'linear-gradient(#2a2a2c,#141416)', boxShadow: '0 30px 60px -20px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.12)' });
    body.innerHTML = `<div style="position:absolute;left:36px;top:30px;font-family:Mono;font-size:15px;letter-spacing:.12em;color:#8d8d88">${it.title || 'RECEIPT'}</div>
      <i style="position:absolute;right:36px;top:34px;width:10px;height:10px;border-radius:50%;background:var(--acc);box-shadow:0 0 12px var(--acc)"></i>
      <div style="position:absolute;left:30px;right:30px;bottom:22px;height:10px;border-radius:6px;background:#050505"></div>`;
    const clip = h('div', 'abs', { left: x + 'px', top: y + 104 + 'px', width: W + 'px', height: '1400px', overflow: 'hidden', zIndex: 2 });
    const paper = h('div', 'abs', { left: 0, top: 0, width: '100%', background: it.paper || '#FBFBF6', color: '#141414', fontFamily: 'Mono', fontWeight: 500,
      padding: '28px 34px 40px', boxShadow: '0 20px 40px -20px rgba(0,0,0,.35)',
      clipPath: 'polygon(0 0,100% 0,100% calc(100% - 12px),' + Array.from({ length: 29 }, (_, i) => `${100 - (i + 1) * 100 / 29}% ${i % 2 ? 'calc(100% - 12px)' : '100%'}`).join(',') + ')' });
    clip.appendChild(paper); w.appendChild(clip); w.appendChild(body);
    if (it.scale && it.scale !== 1) {   // scale the whole printer around its anchor (x, y)
      body.style.transformOrigin = '40px 0'; body.style.transform = `scale(${it.scale})`;
      clip.style.transformOrigin = '0 -104px'; clip.style.transform = `scale(${it.scale})`;
    }
    const L = it.lines.map(l => {
      let e;
      if (l.rule) e = h('div', '', { borderTop: '2px dashed #bbb', margin: '14px 0' });
      else e = h('div', '', { display: 'flex', justifyContent: 'space-between', gap: '20px', fontSize: px(l.big ? 44 : 22), fontWeight: l.big ? 800 : 500,
        fontFamily: l.big ? 'Sans' : 'Mono', letterSpacing: l.big ? '-.03em' : '.02em', padding: l.big ? '8px 0' : '5px 0', textTransform: 'uppercase' },
        `<span>${S.mark(l.l || '')}</span><span>${S.mark(l.r || '')}</span>`);
      paper.appendChild(e);
      return { l, e };
    });
    return {
      update(t) {
        let hgt = 28;
        L.forEach(o => {
          const p = prog(t, o.l.at, 0.28, E.out2);
          const full = o.e.offsetHeight + (o.l.rule ? 28 : 0);
          hgt += full * p;
          o.e.style.clipPath = `inset(0 ${(1 - prog(t, o.l.at, 0.22, E.lin)) * 100}% 0 0)`;
        });
        hgt += 40 * prog(t, L[L.length - 1].l.at, 0.4);
        paper.style.height = hgt + 'px';
        const tr = it.tearAt != null ? prog(t, it.tearAt, 0.9, E.in2) : 0;
        const jig = it.tearAt != null && t > it.tearAt - 0.15 && t < it.tearAt ? Math.sin(t * 90) * 3 : 0;
        paper.style.transform = `translate(${jig + tr * 60}px, ${tr * 1300}px) rotate(${tr * 14}deg)`;
        paper.style.transformOrigin = '0 0';
      },
    };
  };

  // ======================= coin: 3D coin breaks out of a paper sleeve and spins =======================
  // {x,y,size,symbol,label,at,breakAt,turns,spinDur,color}
  M.coin = (it, w) => {
    const D = it.size ?? 420, T = D * 0.09, x = it.x ?? 960, y = it.y ?? 540;
    const pane = h('div', 'abs', { left: x - D / 2 + 'px', top: y - D / 2 + 'px', width: D + 'px', height: D + 'px', perspective: '1400px' });
    const coin = h('div', 'abs', { inset: 0, transformStyle: 'preserve-3d' });
    pane.appendChild(coin); w.appendChild(pane);
    const metal = col(it.color || 'acc');
    for (let i = 0; i < 18; i++) {
      const z = -T / 2 + (T * i) / 17;
      coin.appendChild(h('i', 'abs', { inset: 0, borderRadius: '50%', transform: `translateZ(${z}px)`,
        background: `color-mix(in srgb, ${metal} 55%, #000)` }));
    }
    const face = (back) => {
      const f = h('div', 'abs', { inset: 0, borderRadius: '50%', overflow: 'hidden', display: 'grid', placeItems: 'center', backfaceVisibility: 'hidden',
        transform: `${back ? 'rotateY(180deg) ' : ''}translateZ(${T / 2 + 0.5}px)`,
        background: `radial-gradient(circle at 35% 30%, color-mix(in srgb, ${metal} 40%, #fff) 0%, ${metal} 38%, color-mix(in srgb, ${metal} 60%, #000) 100%)`,
        boxShadow: `inset 0 0 0 ${D * 0.045}px color-mix(in srgb, ${metal} 70%, #000), inset 0 0 0 ${D * 0.06}px color-mix(in srgb, ${metal} 80%, #fff)` });
      f.innerHTML = `<div style="font-family:Anton;font-size:${D * 0.5}px;line-height:1;color:color-mix(in srgb, ${metal} 45%, #000);text-shadow:0 2px 0 color-mix(in srgb, ${metal} 60%, #fff), 0 -2px 0 rgba(0,0,0,.25)">${back ? (it.back || it.symbol || '$') : (it.symbol || '$')}</div>
        <div style="position:absolute;bottom:${D * 0.13}px;font-family:Mono;font-size:${D * 0.04}px;letter-spacing:.2em;color:color-mix(in srgb, ${metal} 40%, #000)">${it.label || ''}</div>
        <i class="gl" style="position:absolute;inset:0;border-radius:50%;background:linear-gradient(105deg,transparent 35%,rgba(255,255,255,.55) 50%,transparent 65%);mix-blend-mode:soft-light"></i>`;
      coin.appendChild(f); return f.querySelector('.gl');
    };
    const g1 = face(false), g2 = face(true);
    // paper sleeve halves
    const sl = [0, 1].map(k => {
      const s = h('div', 'abs', { left: x - D * 0.62 + (k ? D * 0.62 : 0) + 'px', top: y - D * 0.62 + 'px', width: D * 0.62 + 'px', height: D * 1.24 + 'px',
        background: it.sleeve || '#EDE9DF', borderRadius: k ? '0 18px 18px 0' : '18px 0 0 18px', boxShadow: '0 30px 60px -25px rgba(0,0,0,.45)',
        clipPath: k ? 'polygon(0 0,100% 0,100% 100%,0 100%,4% 90%,0 80%,5% 70%,0 60%,4% 50%,0 40%,5% 30%,0 20%,4% 10%)'
                    : 'polygon(0 0,100% 0,96% 10%,100% 20%,95% 30%,100% 40%,96% 50%,100% 60%,95% 70%,100% 80%,96% 90%,100% 100%,0 100%)' });
      s.innerHTML = k ? '' : `<div style="position:absolute;left:24px;top:24px;font-family:Mono;font-size:16px;letter-spacing:.14em;color:#777">${it.sleeveText || 'MINT · 001'}</div>`;
      w.appendChild(s); return s;
    });
    return {
      update(t, lt) {
        const br = it.breakAt ?? it.at + 0.7;
        const rise = E.outExpo(clamp(lt / 0.8));
        sl.forEach((s, k) => {
          const p = prog(t, br, 0.9, E.in2), sd = k ? 1 : -1;
          s.style.transform = `translate(${sd * p * 1300}px, ${(1 - rise) * 500 + p * 260}px) rotate(${sd * p * 38}deg)`;
          s.style.opacity = 1 - prog(t, br + 0.5, 0.3);
        });
        const sp = prog(t, br, it.spinDur ?? 2.4, E.out3);
        const ang = sp * 360 * (it.turns ?? 3) + Math.sin(t * 1.3) * 10 * sp;
        const pop = t < br ? 0.82 : lerp(0.82, 1, prog(t, br, 0.6, E.outBack));
        coin.style.transform = `translateY(${(1 - rise) * 500 - Math.sin(Math.PI * clamp((t - br) / 1.2)) * 70}px) rotateX(${12 * sp}deg) rotateY(${ang}deg) scale(${pop})`;
        const gx = ((ang % 360) + 360) % 360 / 360;
        g1.style.transform = g2.style.transform = `translateX(${(gx - 0.5) * 160}%)`;
      },
    };
  };

  // ======================= aperture: headline splits, a window opens to full frame =======================
  // {text, media, at, openAt, dur, size, color, t0}
  M.aperture = (it, w) => {
    const mk = cls => {
      const e = h('div', 'abs', { left: 0, width: '1920px', top: '50%', textAlign: 'center', fontFamily: 'Anton', textTransform: 'uppercase',
        fontSize: px(it.size || 330), lineHeight: '1', color: col(it.color || 'ink'), transform: 'translateY(-50%)', whiteSpace: 'nowrap' }, S.mark(it.text));
      w.appendChild(e); return e;
    };
    const win = h('div', 'card', { left: 0, top: 0 });
    const img = media(it.media); win.appendChild(img); w.appendChild(win);
    const top = mk(), bot = mk();
    top.style.clipPath = 'inset(0 0 50% 0)'; bot.style.clipPath = 'inset(50% 0 0 0)';
    return {
      update(t, lt) {
        const ent = prog(t, it.at, 0.7, E.outExpo);
        const p = prog(t, it.openAt ?? it.at + 1.2, it.dur ?? 1.1, E.inOut4);
        const gap = p * 1200;
        top.style.transform = `translateY(calc(-50% - ${gap / 2}px)) translateY(${(1 - ent) * 60}px)`;
        bot.style.transform = `translateY(calc(-50% + ${gap / 2}px)) translateY(${(1 - ent) * -60}px)`;
        top.style.opacity = bot.style.opacity = ent;
        const hh = lerp(0, 1080, p), ww = lerp(it.winW ?? 1400, 1920, E.inOut3(p));
        Object.assign(win.style, { left: (1920 - ww) / 2 + 'px', top: (1080 - hh) / 2 + 'px', width: ww + 'px', height: hh + 'px', display: p > 0 ? '' : 'none' });
        img.style.transform = `scale(${lerp(1.25, 1, p)})`;
        feed(img, lt, it);
      },
    };
  };

  // ======================= dots: dot-matrix number, lit dot by dot, then counts =======================
  const G = {
    0: '01110100011001110101110011000101110', 1: '00100011000010000100001000010001110', 2: '01110100010000100010001000100011111',
    3: '11110000010000101110000010000111110', 4: '00010001100101010010111110001000010', 5: '11111100001111000001000011000101110',
    6: '00110010001000011110100011000101110', 7: '11111000010001000100010000100001000', 8: '01110100011000101110100011000101110',
    9: '01110100011000101111000010001001100', $: '00100011111010001110001011111000100', ',': '00000000000000000000001100010001000',
    '.': '00000000000000000000000000110001100', '%': '11001110100001000100010000101110011', ' ': '00000000000000000000000000000000000',
    '+': '00000001000010011111001000010000000', '-': '00000000000000011111000000000000000',
  };
  // {from,to,at,dur,lightDur,prefix,suffix,x,y,cell,color,off,label,commas}
  M.dots = (it, w) => {
    const cell = it.cell ?? 22, fmt = v => {
      let s = Math.round(v).toString();
      if (it.commas !== false) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      return (it.prefix || '') + s + (it.suffix || '');
    };
    const maxLen = fmt(it.to).length;
    const root = h('div', 'abs', { display: 'flex', gap: cell * 1.2 + 'px' });
    if (it.right != null) root.style.right = px(it.right); else root.style.left = px(it.x ?? 140);
    root.style.top = px(it.y ?? 400);
    if (it.label) { const lb = h('div', 'ctr-lbl', { position: 'absolute', top: -cell * 2.2 + 'px', left: 0, color: col(it.labelColor || it.color || 'ink') }, it.label); root.appendChild(lb); }
    w.appendChild(root);
    const glyphs = Array.from({ length: maxLen }, () => {
      const g = h('div', '', { display: 'grid', gridTemplateColumns: `repeat(5, ${cell}px)`, gap: cell * 0.22 + 'px' });
      const d = Array.from({ length: 35 }, () => { const e = h('i', '', { width: cell + 'px', height: cell + 'px', borderRadius: '50%', display: 'block' }); g.appendChild(e); return e; });
      root.appendChild(g); return d;
    });
    const on = col(it.color || 'ink'), off = it.off || 'rgba(127,127,127,.14)', R = S.rng(it.seed || 5);
    const order = glyphs.map(d => d.map(() => R()));
    return {
      update(t) {
        const lp = prog(t, it.at, it.lightDur ?? 0.9, E.lin);
        const v = lerp(it.from ?? 0, it.to, prog(t, it.at + (it.delay ?? 0.4), it.dur ?? 1.2, E.out3));
        const s = fmt(v).padStart(maxLen, ' ');
        glyphs.forEach((d, gi) => {
          const bits = G[s[gi]] || G[' '];
          d.forEach((e, k) => {
            const lit = bits[k] === '1' && order[gi][k] < lp;
            e.style.background = lit ? on : off;
            e.style.transform = `scale(${lit ? 1 : 0.55})`;
          });
        });
      },
    };
  };
})();
