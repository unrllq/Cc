/* STUDIO modules. Signature: S.mods.name = (item, wrap) => ({ update(t, lt) }) */
(() => {
  const S = window.STUDIO, M = S.mods;
  const { clamp, lerp, E, prog, h, col, px } = S;

  // ======================= bg =======================
  // {color} | {media, ken:[s0,s1], t0, dim}
  M.bg = (it, w) => {
    w.style.background = col(it.color || 'paper');
    let img;
    if (it.media) {
      img = h('img', 'cover', { position: 'absolute', inset: 0 });
      w.appendChild(img);
      if (it.dim) w.appendChild(h('div', 'abs', { inset: 0, background: `rgba(0,0,0,${it.dim})` }));
    }
    return {
      update(t, lt) {
        if (!img) return;
        S.setImg(img, S.src(it.media, lt, it));
        const k = it.ken || [1, 1];
        img.style.transform = `scale(${lerp(k[0], k[1], clamp(lt / (it.until - it.at)))})`;
      },
    };
  };

  // ======================= kinetic =======================
  // {x,y,w,align,size,color,lines:[{text,at,style,size,color,dx,mk}], exit:true|false, stagger}
  M.kinetic = (it, w) => {
    const root = h('div', 'kin', {
      left: px(it.x ?? 140), top: px(it.y ?? 300), width: it.w ? px(it.w) : 'auto',
      alignItems: { left: 'flex-start', center: 'center', right: 'flex-end' }[it.align || 'left'],
      textAlign: it.align || 'left', color: col(it.color || 'ink'), gap: px(it.gap ?? 0),
    });
    if (it.align === 'center' && it.x == null) { root.style.left = '0'; root.style.width = '1920px'; }
    if (it.anchor === 'bottom') { root.style.top = 'auto'; root.style.bottom = px(it.bottom ?? 120); }
    w.appendChild(root);
    const L = it.lines.map((l, i) => {
      const st = l.style || it.style || 'sans';
      const line = h('div', 'kl st-' + st, { fontSize: px(l.size || it.size || 140), marginLeft: px(l.dx || 0) });
      if (l.color) line.style.color = col(l.color);
      const inner = h('span', 'kli', null, S.mark(l.text));
      line.appendChild(inner);
      root.appendChild(line);
      const o = { l, line, inner, st, at: l.at ?? it.at + i * (it.stagger ?? 0.12), mks: [...inner.querySelectorAll('.mk')] };
      if (l.mk) o.mks.forEach(m => m.style.setProperty('--mk', col(l.mk)));
      if (st === 'block') { inner.innerHTML = `<span class="bt">${S.mark(l.text)}</span>`; o.bt = inner.firstChild; o.blk = h('i', 'blk'); if (l.blk) o.blk.style.background = col(l.blk); inner.appendChild(o.blk); }
      if (st === 'sweep') { o.bar = h('i', 'sw-bar'); inner.appendChild(o.bar); inner.style.position = 'relative'; }
      return o;
    });
    const ex = it.exit === false ? null : (it.exitAt ?? it.until - 0.36);
    return {
      update(t) {
        L.forEach((o, i) => {
          const { inner, at } = o;
          let y = 0, op = 1, clip = '';
          if (o.st === 'block') {
            const a = prog(t, at, 0.34, E.inOut4), b = prog(t, at + 0.36, 0.36, E.inOut4);
            o.blk.style.transformOrigin = b > 0 ? 'right center' : 'left center';
            o.blk.style.transform = `scaleX(${b > 0 ? 1 - b : a})`;
            o.bt.style.opacity = t >= at + 0.34 ? 1 : 0;
            op = t >= at ? 1 : 0;
          } else if (o.st === 'sweep') {
            const p = prog(t, at, 0.7, E.inOut3);
            inner.style.clipPath = `inset(-10% ${(1 - p) * 100}% -10% -5%)`;
            o.bar.style.left = `calc(${p * 100}% - .03em)`;
            o.bar.style.opacity = p > 0 && p < 1 ? 1 : 0;
          } else {
            const p = prog(t, at, o.st === 'mono' ? 0.4 : 0.6, E.outExpo);
            y = (1 - p) * 112;
            op = t < at ? 0 : 1;
          }
          if (ex != null) {
            const q = prog(t, ex + i * 0.035, 0.32, E.in3);
            y -= q * 112;
          }
          inner.style.transform = `translateY(${y}%)`;
          inner.style.visibility = op ? 'visible' : 'hidden';
          o.mks.forEach((m, k) => m.style.setProperty('--p', prog(t, at + 0.22 + k * 0.1, 0.38, E.inOut3)));
        });
      },
    };
  };

  // ======================= counter (odometer) =======================
  // {at,dur,from,to,prefix,suffix,size,font,color,x,y,right,label,commas,pad}
  M.counter = (it, w) => {
    const to = Math.round(it.to), digits = String(Math.max(Math.abs(to), Math.abs(it.from || 0))).length;
    const font = it.font || 'Anton';
    const box = h('div', 'ctr', { fontFamily: font === 'sans' ? 'Sans' : font, fontWeight: font === 'sans' ? 800 : 400,
      fontSize: px(it.size || 300), color: col(it.color || 'ink'), flexDirection: 'column', alignItems: it.right != null ? 'flex-end' : 'flex-start',
      letterSpacing: font === 'sans' ? '-.05em' : '-.01em' });
    if (it.right != null) box.style.right = px(it.right); else box.style.left = px(it.x ?? 140);
    if (it.bottom != null) box.style.bottom = px(it.bottom); else box.style.top = px(it.y ?? 300);
    w.appendChild(box);
    if (it.label) { const lb = h('div', 'ctr-lbl', { color: col(it.labelColor || it.color || 'ink') }, it.label); box.appendChild(lb); }
    const num = h('div', 'num');
    box.appendChild(num);
    if (it.prefix) num.appendChild(h('span', 'sep', null, it.prefix));
    const cols = [];
    for (let k = digits - 1; k >= 0; k--) {
      const c = h('span', 'col'), strip = h('span', 'strip');
      strip.innerHTML = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(d => `<span>${d}</span>`).join('');
      c.appendChild(strip); num.appendChild(c);
      cols.push({ k, c, strip });
      if (it.commas !== false && k > 0 && k % 3 === 0) num.appendChild(h('span', 'sep', null, ','));
    }
    if (it.suffix) num.appendChild(h('span', 'sep', { marginLeft: '.04em' }, it.suffix));
    const sm = x => x * x * (3 - 2 * x);
    return {
      update(t) {
        const p = prog(t, it.at + (it.delay || 0), it.dur ?? 0.8, E[it.ease || 'out4']);
        const v = lerp(it.from || 0, to, p);
        const ap = prog(t, it.at, 0.45, E.outExpo);
        box.style.transform = `translateY(${(1 - ap) * 40}px)`;
        box.style.opacity = ap;
        cols.forEach(({ k, c, strip }) => {
          const base = 10 ** k;
          let pos = k === 0 ? v : Math.floor(v / base) + sm(clamp(((v % base) / base - 0.9) / 0.1));
          if (p >= 1) pos = Math.floor(to / base);
          const m = ((pos % 10) + 10) % 10;
          strip.style.transform = `translateY(${-m}em)`;
          c.style.opacity = !it.pad && k > 0 && v < base - 0.5 && Math.abs(to) >= base ? 0.13 : 1;
        });
      },
    };
  };

  // ======================= card (media in a frame) =======================
  // {media,x,y,w,h,r,enter:'wipe'|'rise'|'scale'|'none',t0,speed,ken,cap,capPos,border}
  M.card = (it, w) => {
    const c = h('div', 'card', { left: px(it.x), top: px(it.y), width: px(it.w), height: px(it.h), borderRadius: px(it.r ?? 0) });
    if (it.border) c.style.boxShadow = `0 0 0 ${it.border[0]}px ${col(it.border[1])}`;
    if (it.shadow) c.style.boxShadow = '0 40px 80px -30px rgba(0,0,0,.5)';
    const img = h('img');
    c.appendChild(img); w.appendChild(c);
    let cap;
    if (it.cap) {
      cap = h('div', 'cap', { color: col(it.capColor || 'ink') }, it.cap);
      const pos = it.capPos || 'below';
      if (pos === 'below') Object.assign(cap.style, { left: px(it.x), top: px(it.y + it.h + 14) });
      else Object.assign(cap.style, { left: px(it.x), top: px(it.y - 30) });
      w.appendChild(cap);
    }
    return {
      update(t, lt) {
        S.setImg(img, S.src(it.media, lt, it));
        const k = it.ken || [1.0, 1.06];
        img.style.transform = `scale(${lerp(k[0], k[1], clamp(lt / Math.max(1, it.until - it.at)))})`;
        const en = it.enter || 'wipe', p = prog(t, it.at, 0.7, E.inOut4);
        if (en === 'wipe') c.style.clipPath = `inset(${(1 - p) * 100}% 0 0 0 round ${px(it.r ?? 0)})`;
        else if (en === 'rise') { c.style.transform = `translateY(${(1 - prog(t, it.at, 0.7, E.outExpo)) * 120}px)`; c.style.opacity = prog(t, it.at, 0.25); }
        else if (en === 'scale') c.style.transform = `scale(${lerp(0.6, 1, prog(t, it.at, 0.6, E.outBack))})`;
        if (cap) cap.style.opacity = prog(t, it.at + 0.3, 0.2);
      },
    };
  };

  // ======================= pill (UI label) =======================
  M.pill = (it, w) => {
    const p = h('div', 'pill', { left: px(it.x), top: px(it.y), background: col(it.bg || 'ink'), color: col(it.color || 'paper'), fontSize: px(it.size || 20) },
      (it.dot !== false ? `<i class="dot" style="background:${col(it.dotColor || 'acc')}"></i>` : '') + S.mark(it.text));
    w.appendChild(p);
    return { update(t) { const q = prog(t, it.at, 0.5, E.spring); p.style.transform = `scale(${q})`; p.style.transformOrigin = 'left center'; } };
  };

  // ======================= iris: photo-word in a line that becomes the frame =======================
  // {rows:[[{t,at}|{media,at,w}]], size, y, color, expandAt, expandDur, shrinkAt, shrinkTo:{x,y,w,h,r}, t0}
  M.iris = (it, w) => {
    const root = h('div', 'kin', { left: 0, width: '1920px', top: px(it.y ?? 380), alignItems: 'center', color: col(it.color || 'ink'), gap: px(it.gap ?? 6) });
    w.appendChild(root);
    const parts = [];
    let pill, pimg, pdef;
    it.rows.forEach(row => {
      const r = h('div', '', { display: 'flex', alignItems: 'center', gap: '.22em', fontSize: px(it.size || 150) });
      root.appendChild(r);
      row.forEach(pt => {
        if (pt.media) {
          pdef = pt;
          pill = h('span', '', { display: 'inline-block', width: (pt.w || 2.2) + 'em', height: '.74em', borderRadius: '999px', overflow: 'hidden', background: '#111' });
          pimg = h('img', 'cover');
          pill.appendChild(pimg);
          r.appendChild(pill);
          parts.push({ el: pill, at: pt.at, pill: true });
        } else {
          const m = h('span', 'kl st-' + (pt.style || 'sans'));
          const inner = h('span', 'kli', null, S.mark(pt.t));
          m.appendChild(inner); r.appendChild(m);
          parts.push({ el: inner, at: pt.at });
        }
      });
    });
    const big = h('div', 'card', { left: 0, top: 0, display: 'none' });
    const bimg = h('img');
    big.appendChild(bimg); w.appendChild(big);
    let rect0;
    return {
      update(t, lt) {
        const ex = it.expandAt ?? 1e9, ed = it.expandDur ?? 0.8;
        const src = S.src(pdef.media, t - pdef.at, it);
        parts.forEach(p => {
          if (p.pill) {
            const q = prog(t, p.at, 0.6, E.outBack);
            p.el.style.transform = `scale(${q})`;
            p.el.style.visibility = t >= ex ? 'hidden' : 'visible';
          } else {
            const q = prog(t, p.at, 0.6, E.outExpo);
            p.el.style.transform = `translateY(${(1 - q) * 112}%)`;
            p.el.style.visibility = t < p.at ? 'hidden' : 'visible';
          }
        });
        S.setImg(pimg, src);
        if (t < ex) { big.style.display = 'none'; root.style.opacity = 1; root.style.transform = ''; return; }
        if (!rect0) { const r = pill.getBoundingClientRect(); rect0 = { x: r.left, y: r.top, w: r.width, h: r.height }; }
        const p = prog(t, ex, ed, E.inOut4);
        root.style.opacity = 1 - prog(t, ex, ed * 0.6);
        root.style.transform = `scale(${1 + p * 0.6})`;
        let R = { x: lerp(rect0.x, 0, p), y: lerp(rect0.y, 0, p), w: lerp(rect0.w, 1920, p), h: lerp(rect0.h, 1080, p), r: lerp(rect0.h / 2, 0, p) };
        if (it.shrinkAt != null && t >= it.shrinkAt) {
          const q = prog(t, it.shrinkAt, it.shrinkDur ?? 0.8, E.inOut4), s = it.shrinkTo;
          R = { x: lerp(0, s.x, q), y: lerp(0, s.y, q), w: lerp(1920, s.w, q), h: lerp(1080, s.h, q), r: lerp(0, s.r ?? 0, q) };
        }
        Object.assign(big.style, { display: '', left: R.x + 'px', top: R.y + 'px', width: R.w + 'px', height: R.h + 'px', borderRadius: R.r + 'px' });
        S.setImg(bimg, src);
      },
    };
  };

  // ======================= toast stack =======================
  // {x,y,w,items:[{at,app,title,body,icon,iconBg,iconColor,time}]}
  M.toast = (it, w) => {
    const step = it.step ?? 128;
    const T = it.items.map(d => {
      const e = h('div', 'toast', { width: px(it.w || 640) },
        `<div class="ic" style="background:${col(d.iconBg || 'ink')};color:${col(d.iconColor || 'acc')}">${d.icon || '$'}</div>
         <div class="tx"><div class="t1"><span>${d.title}</span><i>${d.time || 'now'}</i></div><div class="t2">${S.mark(d.body)}</div></div>`);
      w.appendChild(e);
      return { d, e };
    });
    return {
      update(t) {
        T.forEach((o, i) => {
          const a = o.d.at;
          const drop = prog(t, a, 0.9, E.spring);
          let y = (1 - drop) * -220, sc = 1, n = 0;
          for (let j = i + 1; j < T.length; j++) { const q = prog(t, T[j].d.at, 0.8, E.spring); y += q * step; n += q; }
          sc = 1 - n * 0.05;
          o.e.style.transform = `translate(${px(it.x)},${(it.y ?? 80) + y}px) scale(${sc})`;
          o.e.style.opacity = t < a ? 0 : clamp(prog(t, a, 0.2) * (1 - n * 0.25));
          o.e.style.zIndex = 100 + i;
        });
      },
    };
  };

  // ======================= spread: stack -> collage =======================
  // {images:[], at, spreadAt, dur, cw, ch, targets:[[x,y,rot,scale]]}
  M.spread = (it, w) => {
    const cw = it.cw || 360, ch = it.ch || 460, R = S.rng(it.seed || 7);
    const def = [[-640, -250, -9, 0.9], [620, -270, 7, 0.85], [-700, 230, 6, 0.95], [690, 240, -6, 0.92], [-260, -330, 4, 0.7], [250, 330, -5, 0.75], [0, -360, -3, 0.6], [-30, 360, 3, 0.65]];
    const C = it.images.map((m, i) => {
      const c = h('div', 'card', { left: px(960 - cw / 2), top: px(540 - ch / 2), width: px(cw), height: px(ch), borderRadius: '14px', boxShadow: '0 30px 60px -25px rgba(0,0,0,.5)' });
      const img = h('img');
      c.appendChild(img); w.appendChild(c);
      return { m, c, img, r0: (R() - 0.5) * 16, ox: (R() - 0.5) * 30, oy: (R() - 0.5) * 30, tg: (it.targets || def)[i % def.length] };
    });
    return {
      update(t, lt) {
        C.forEach((o, i) => {
          S.setImg(o.img, S.src(o.m, lt));
          const deal = prog(t, it.at + i * 0.07, 0.55, E.outExpo);
          const sp = prog(t, (it.spreadAt ?? it.at + 1) + i * 0.04, it.dur ?? 0.9, E.inOut4);
          const x = lerp(o.ox, o.tg[0], sp), y = lerp(o.oy + (1 - deal) * 900, o.tg[1], sp), r = lerp(o.r0, o.tg[2], sp), s = lerp(1, o.tg[3], sp);
          o.c.style.transform = `translate(${x}px,${y}px) rotate(${r}deg) scale(${s})`;
          o.c.style.visibility = t < it.at + i * 0.07 ? 'hidden' : 'visible';
        });
      },
    };
  };

  // ======================= panel (wallet / UI card) =======================
  // {x,y,w,head,headR,title,rows:[{k,v,at,color}]}
  M.panel = (it, w) => {
    const p = h('div', 'panel', { left: px(it.x), top: px(it.y), width: px(it.w || 760) });
    p.appendChild(h('div', 'ph', null, `<span>${it.head || ''}</span><span>${it.headR || ''}</span>`));
    const title = h('div', 'pt', null, S.mark(it.title || ''));
    p.appendChild(title);
    const rows = (it.rows || []).map(r => {
      const e = h('div', 'row', null, `<span class="k">${r.k}</span><span class="v">${S.mark(r.v)}</span>`);
      if (r.color) e.querySelector('.v').style.color = col(r.color);
      p.appendChild(e);
      return { r, e, v: e.querySelector('.v'), full: e.querySelector('.v').textContent };
    });
    w.appendChild(p);
    return {
      update(t) {
        const a = prog(t, it.at, 0.8, E.outExpo);
        p.style.transform = `translateY(${(1 - a) * 160}px)`;
        p.style.opacity = prog(t, it.at, 0.3);
        rows.forEach(o => {
          const q = prog(t, o.r.at ?? it.at, 0.45, E.outExpo);
          o.e.style.opacity = t < (o.r.at ?? it.at) ? 0 : 1;
          o.e.style.transform = `translateX(${(1 - q) * 40}px)`;
          if (o.r.type) {
            const n = Math.floor(o.full.length * prog(t, o.r.at, 0.5, E.lin));
            o.v.textContent = o.full.slice(0, n);
          }
        });
      },
    };
  };

  // ======================= browser (screenlife) =======================
  // {x,y,w,h,at,url,tab,site,h1,sub,text,pasteAt,typeAt,typeDur,focusAt,clickAt,loadAt,cam:[[t,scale,ox,oy]],cursor:[[t,x,y]]}
  M.browser = (it, w) => {
    const b = h('div', 'bw', { left: px(it.x ?? 210), top: px(it.y ?? 110), width: px(it.w ?? 1500), height: px(it.h ?? 860) });
    b.innerHTML = `
      <div class="chrome"><div class="dots"><i></i><i></i><i></i></div><div class="tab">● ${it.tab || it.site}</div><div class="url">https://${it.url}</div></div>
      <div class="page"><div class="bar"></div>
        <div class="nav"><div class="logo"><b></b>${it.site}</div><div class="links"><span>Blockchain</span><span>Tokens</span><span>Analytics</span><span>Sign in</span></div></div>
        <div class="hero"><div class="h1">${S.mark(it.h1 || '')}</div><div class="sub">${it.sub || ''}</div>
          <div class="search"><div class="field"></div><div class="btn">Search ↵</div></div></div>
        <div class="res"></div></div>`;
    const cur = h('div', 'cursor', null, `<svg viewBox="0 0 34 34" width="34" height="34"><path d="M4 2 L4 28 L11 21 L16 32 L21 30 L16 19 L26 19 Z" fill="#0a0a0a" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/></svg>`);
    const rip = h('div', 'ripple');
    b.appendChild(rip); b.appendChild(cur);
    w.appendChild(b);
    const field = b.querySelector('.field'), search = b.querySelector('.search'), btn = b.querySelector('.btn'), bar = b.querySelector('.bar'), res = b.querySelector('.res');
    const rows = (it.rows || []).map(r => `<div class="rrow">${r.map(c => `<span>${c}</span>`).join('')}</div>`).join('');
    res.innerHTML = `<div class="rrow hd"><span>Txn hash</span><span>From</span><span>To</span><span>Amount</span></div>` + rows;
    const rr = [...res.children];
    const key = (arr, t, f) => {
      if (!arr || !arr.length) return null;
      if (t <= arr[0][0]) return arr[0].slice(1);
      for (let i = 0; i < arr.length - 1; i++) {
        const a = arr[i], c = arr[i + 1];
        if (t < c[0]) { const p = E.inOut3(clamp((t - a[0]) / (c[0] - a[0]))); return a.slice(1).map((v, k) => lerp(v, c[k + 1], p)); }
      }
      return arr[arr.length - 1].slice(1);
    };
    return {
      update(t, lt) {
        const en = prog(t, it.at, 0.9, E.outExpo);
        const cam = key(it.cam, t) || [1, 50, 50];
        b.style.setProperty('--ox', cam[1] + '%'); b.style.setProperty('--oy', cam[2] + '%');
        b.style.transform = `translateY(${(1 - en) * 700}px) scale(${cam[0]})`;
        // text
        let txt = '', sel = false;
        if (it.pasteAt != null && t >= it.pasteAt) { txt = it.text; sel = t < it.pasteAt + 0.5; }
        if (it.typeAt != null) txt = it.text.slice(0, Math.floor(it.text.length * prog(t, it.typeAt, it.typeDur || 1, E.lin)));
        const focus = t >= (it.focusAt ?? 1e9);
        search.classList.toggle('focus', focus);
        const blink = Math.floor(t * 2.2) % 2 === 0 || (it.typeAt != null && t < it.typeAt + (it.typeDur || 1));
        field.innerHTML = txt ? `<span class="${sel ? 'sel' : ''}">${txt}</span>${focus && blink ? '<span class="caret"></span>' : ''}`
          : `${focus && blink ? '<span class="caret"></span>' : ''}<span class="ph">${it.placeholder || 'Search by Address / Txn Hash / Block'}</span>`;
        // cursor
        const c = key(it.cursor, t);
        if (c) {
          const click = it.clickAt != null && t >= it.clickAt && t < it.clickAt + 0.14;
          cur.style.transform = `translate(${c[0]}px,${c[1]}px) scale(${click ? 0.82 : 1})`;
          btn.style.transform = click ? 'scale(.95)' : '';
          if (it.clickAt != null) {
            const rp = prog(t, it.clickAt, 0.5, E.out3);
            Object.assign(rip.style, { left: c[0] + 4 + 'px', top: c[1] + 2 + 'px', width: rp * 120 + 'px', height: rp * 120 + 'px', opacity: t >= it.clickAt ? 1 - rp : 0 });
          }
        }
        // loading + results
        const ld = it.loadAt ?? 1e9;
        bar.style.width = (t >= ld ? lerp(0, 100, prog(t, ld, it.loadDur || 0.9, E.out2)) : 0) + '%';
        bar.style.opacity = t >= ld + (it.loadDur || 0.9) + 0.2 ? 0 : 1;
        rr.forEach((r, i) => { const q = prog(t, ld + 0.5 + i * 0.08, 0.4, E.outExpo); r.style.opacity = q; r.style.transform = `translateY(${(1 - q) * 20}px)`; });
      },
    };
  };

  // ======================= hud =======================
  // {left,right,chapters:[[t,text]],tc:true,grid:true,inset}
  M.hud = (it, w) => {
    const d = h('div', 'hud'), I = it.inset ?? 44;
    const tk = (css, bw) => { const e = h('i', 'tk', css); e.style.borderWidth = bw; d.appendChild(e); };
    tk({ left: px(I), top: px(I) }, '2px 0 0 2px'); tk({ right: px(I), top: px(I) }, '2px 2px 0 0');
    tk({ left: px(I), bottom: px(I) }, '0 0 2px 2px'); tk({ right: px(I), bottom: px(I) }, '0 2px 2px 0');
    const L = h('div', 'lbl', { left: px(I + 38), top: px(I + 2) }, it.left || '');
    const Rr = h('div', 'lbl', { right: px(I + 38), top: px(I + 2) }, it.right || '');
    const ch = h('div', 'lbl', { left: px(I + 38), bottom: px(I + 2) });
    const tc = h('div', 'lbl', { right: px(I + 38), bottom: px(I + 2) });
    const mid = h('div', 'lbl', { left: '50%', top: px(I + 2), transform: 'translateX(-50%)' }, it.center || '');
    [L, Rr, ch, tc, mid].forEach(e => d.appendChild(e));
    if (it.grid) for (const x of [480, 960, 1440]) d.appendChild(h('i', 'gl', { left: x + 'px', top: px(I + 30), width: '1px', height: '10px' }));
    w.appendChild(d);
    return {
      update(t) {
        let c = '';
        for (const [a, s] of it.chapters || []) if (t >= S.ref(a)) c = s;
        ch.textContent = c;
        const f = Math.round(t * S.fps), fr = f % S.fps, s = Math.floor(f / S.fps);
        const p2 = n => String(n).padStart(2, '0');
        tc.textContent = `TC ${p2(Math.floor(s / 3600))}:${p2(Math.floor(s / 60) % 60)}:${p2(s % 60)}:${p2(fr)}`;
      },
    };
  };

  // ======================= grain =======================
  M.grain = (it, w) => {
    const cv = h('canvas', '', { position: 'absolute', inset: 0, width: '1920px', height: '1080px', opacity: it.opacity ?? 0.09, mixBlendMode: it.blend || 'overlay', imageRendering: 'pixelated' });
    cv.width = 640; cv.height = 360;
    w.appendChild(cv);
    const g = cv.getContext('2d'), id = g.createImageData(640, 360);
    return {
      update() {
        const r = S.rng(Math.floor(S.frame / (it.hold || 2)) * 7919 + 13), D = id.data;
        for (let i = 0; i < D.length; i += 4) { const v = (r() * 255) | 0; D[i] = D[i + 1] = D[i + 2] = v; D[i + 3] = 255; }
        g.putImageData(id, 0, 0);
      },
    };
  };

  // ======================= transitions =======================
  // blocks: rows of two blocks sliding in from both edges, meet at `at`, then open (Block Transition 36478)
  M.blocks = (it, w) => {
    const n = it.rows || 6, rh = 1080 / n, dur = it.dur ?? 0.9, stag = it.stagger ?? 0.05;
    const B = [];
    for (let i = 0; i < n; i++) for (const side of [0, 1]) {
      const e = h('div', 'abs', { top: i * rh - 1 + 'px', height: rh + 2 + 'px', width: '961px', left: side ? '959px' : '0', background: col(it.color || 'acc') });
      w.appendChild(e); B.push({ e, i, side });
    }
    const mid = it.mid;
    return {
      update(t) {
        B.forEach(({ e, i, side }) => {
          const ii = side ? n - 1 - i : i;
          const pin = prog(t, mid - dur / 2 - (n - 1) * stag + ii * stag, dur / 2, E.inOut3);
          const pout = prog(t, mid + ii * stag, dur / 2, E.inOut3);
          const x = t < mid ? (1 - pin) * 101 : pout * 101;
          e.style.transform = `translateX(${side ? x : -x}%)`;
        });
      },
    };
  };
  // pixels: random cells snap on before `mid`, snap off after (Pixelated reveal 20033)
  M.pixels = (it, w) => {
    const cols = it.cols || 16, rows = Math.round(cols * 9 / 16), cw = 1920 / cols, chh = 1080 / rows, dur = it.dur ?? 0.7, R = S.rng(it.seed || 3);
    const C = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const e = h('div', 'abs', { left: x * cw + 'px', top: y * chh + 'px', width: cw + 1 + 'px', height: chh + 1 + 'px', background: col(it.color || 'ink') });
      w.appendChild(e); C.push({ e, a: R() * dur * 0.5, b: R() * dur * 0.5 });
    }
    return { update(t) { C.forEach(c => { c.e.style.opacity = t < it.mid ? (t >= it.mid - dur / 2 + c.a ? 1 : 0) : (t < it.mid + c.b ? 1 : 0); }); } };
  };
  // square: colour square grows from a point to cover, then wipes away up
  M.square = (it, w) => {
    const e = h('div', 'abs', { background: col(it.color || 'acc'), width: '10px', height: '10px', left: 0, top: 0 });
    w.appendChild(e);
    const dur = it.dur ?? 0.8, x = it.x ?? 960, y = it.y ?? 540;
    return {
      update(t) {
        if (t < it.mid) {
          const p = prog(t, it.mid - dur / 2, dur / 2, E.inOut4), s = lerp(0, 4400, p);
          Object.assign(e.style, { left: x - s / 2 + 'px', top: y - s / 2 + 'px', width: s + 'px', height: s + 'px', transform: `rotate(${(1 - p) * 45}deg)` });
        } else {
          const p = prog(t, it.mid, dur / 2, E.inOut4);
          Object.assign(e.style, { left: 0, top: -p * 1080 + 'px', width: '1920px', height: '1080px', transform: '' });
        }
      },
    };
  };
  // transitions are authored with `mid`; their item window is derived
  for (const k of ['blocks', 'pixels', 'square']) {
    const f = M[k];
    M[k] = (it, w) => { it.mid = it.mid ?? it.at; it.at = it.mid - (it.dur ?? 0.9) / 2 - 0.4; it.until = it.mid + (it.dur ?? 0.9) / 2 + 0.4; return f(it, w); };
  }
})();
