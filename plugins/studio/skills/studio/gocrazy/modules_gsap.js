/* GOCRAZY modules, studio pack: GSAP, Lottie, Rive. Same contract as the other modules: a pure function of time (every timeline is paused and seeked). */
(() => {
  const S = window.STUDIO, M = S.mods, { h, px, col, mark } = S;
  gsap.registerPlugin(SplitText, MorphSVGPlugin, DrawSVGPlugin, ScrambleTextPlugin, CustomEase, Flip);
  gsap.ticker.sleep(); gsap.config({ nullTargetWarn: false });
  CustomEase.create('snap', 'M0,0 C0.05,0.7 0.1,1 1,1'); CustomEase.create('punch', 'M0,0 C0.2,0 0.1,1.25 0.45,1.06 0.7,0.98 0.8,1 1,1');
  const box = (it, w, css = {}) => { const e = h('div', 'abs', { left: px(it.x ?? 0), top: px(it.y ?? 0), ...(it.w && { width: px(it.w) }), ...(it.h && { height: px(it.h) }), ...css }); w.appendChild(e); return e; };
  const seek = (it, tl) => ({ update(t) { tl.seek(Math.max(0, t - it.at), true); } });
  const out = (it, tl, el, vars) => { if (it.out !== false && it.until < 1e8) tl.to(el, { duration: it.outDur ?? .35, ease: 'power3.in', ...vars }, Math.max(0, it.until - it.at - (it.outDur ?? .35))); };

  // gtext: {text, size, font, color, x, y, w, fx, by:"chars|words|lines", stagger, dur}
  const FX = {
    rise: { mask: 1, from: { yPercent: 135 }, ease: 'power4.out' }, drop: { from: { yPercent: -160, rotation: () => gsap.utils.random(-25, 25), opacity: 0 }, ease: 'bounce.out', dur: .9 },
    flip: { from: { rotationX: -95, transformOrigin: '50% 100%', opacity: 0 }, ease: 'back.out(1.8)' }, blur: { from: { filter: 'blur(28px)', opacity: 0, scale: 1.3 }, ease: 'power3.out' },
    punch: { from: { scale: 0 }, ease: 'punch' }, scatter: { from: { x: () => gsap.utils.random(-700, 700), y: () => gsap.utils.random(-500, 500), rotation: () => gsap.utils.random(-180, 180), opacity: 0 }, ease: 'expo.out', dur: 1.1 },
    wave: { from: { yPercent: 70, skewX: 30, opacity: 0 }, ease: 'elastic.out(1,.55)', dur: 1.1 },
  };
  M.gtext = (it, w) => {
    const e = box(it, w, { fontFamily: it.font || 'Sans', fontWeight: it.weight ?? 800, fontSize: px(it.size ?? 150), lineHeight: it.lh ?? 1, letterSpacing: it.ls ?? '-.03em', color: col(it.color || 'ink'), textAlign: it.align || 'left', perspective: '900px' });
    e.innerHTML = mark(it.text); gsap.utils.random = seeded(it.seed ?? 7);
    const tl = gsap.timeline({ paused: true });
    if (it.fx === 'scramble') { const tx = e.textContent; e.textContent = ''; tl.to(e, { duration: it.dur ?? 1, ease: 'none', scrambleText: { text: tx, chars: it.chars || 'АБВГДЖЗИКЛМН0123456789#%&', speed: .5 } }, 0); }
    else {
      const f = FX[it.fx || 'rise'], by = it.by || 'chars', sp = new SplitText(e, { type: by === 'chars' ? 'words,chars' : by, ...(f.mask && { mask: by }) });
      if (f.mask) (sp.masks || []).forEach(m => { m.style.paddingTop = '.22em'; m.style.marginTop = '-.22em'; m.style.paddingBottom = '.12em'; m.style.marginBottom = '-.12em'; });   // room for Й, Ё, Щ
      tl.from(sp[by], { ...f.from, duration: it.dur ?? f.dur ?? .7, ease: f.ease, stagger: { each: it.stagger ?? (by === 'chars' ? .025 : .08), from: it.from || 'start' } }, 0);
    }
    out(it, tl, e, { yPercent: -40, opacity: 0 }); return seek(it, tl);
  };
  function seeded(s) { const r = S.rng(s); return (a, b) => a + (b - a) * r(); }

  // gdraw: line drawing. {svg:"<svg…>" | paths:["M…"], vb:"0 0 100 100", color, stroke, dur, stagger, fill}
  M.gdraw = (it, w) => {
    const e = box(it, w); e.innerHTML = it.svg || `<svg viewBox="${it.vb || '0 0 100 100'}" width="100%" height="100%" fill="none" stroke-linecap="round" stroke-linejoin="round">${it.paths.map(d => `<path d="${d}"/>`).join('')}</svg>`;
    const p = e.querySelectorAll('path,line,polyline,polygon,circle,ellipse,rect'); p.forEach(x => { x.style.stroke = col(it.color || 'ink'); x.style.strokeWidth = it.stroke ?? 2; x.style.fill = 'transparent'; });
    const tl = gsap.timeline({ paused: true }).from(p, { drawSVG: '50% 50%', duration: it.dur ?? 1.2, ease: 'power2.inOut', stagger: it.stagger ?? .12 }, 0);
    if (it.fill) tl.to(p, { fill: col(it.fill), duration: .4 }, '>-.2'); out(it, tl, e, { opacity: 0 }); return seek(it, tl);
  };

  // gmorph: one shape turns into the next. {paths:["M…","M…"], vb, color, hold, dur, x,y,w,h}
  M.gmorph = (it, w) => {
    const e = box(it, w); e.innerHTML = `<svg viewBox="${it.vb || '0 0 100 100'}" width="100%" height="100%"><path d="${it.paths[0]}"/></svg>`; const p = e.querySelector('path'); p.style.fill = col(it.color || 'acc');
    const tl = gsap.timeline({ paused: true }).from(p, { scale: 0, transformOrigin: '50% 50%', duration: .5, ease: 'back.out(2)' }, 0); let t = .5 + (it.hold ?? .6);
    it.paths.slice(1).forEach((d, i) => { const at = it.times?.[i] != null ? it.times[i] - it.at : t; tl.to(p, { morphSVG: { shape: d, type: 'rotational' }, duration: it.dur ?? .7, ease: 'expo.inOut' }, at); t = at + (it.dur ?? .7) + (it.hold ?? .6); });
    out(it, tl, e, { opacity: 0, scale: .6 }); return seek(it, tl);
  };

  // gtrans: covers the screen, middle of the cover = mid. {mid, kind:"stairs|iris|shutter|liquid", color, color2, dur}. Set z:80
  M.gtrans = (it, w) => {
    const D = it.dur ?? 1, t0 = it.mid - D / 2, tl = gsap.timeline({ paused: true }), A = col(it.color || 'acc'), B = col(it.color2 || 'ink'), k = it.kind || 'stairs', hf = D / 2;
    const add = css => { const e = h('div', 'abs', css); w.appendChild(e); return e; };
    if (k === 'stairs' || k === 'shutter') {
      const n = it.n ?? 9, v = k === 'stairs'; [B, A].forEach((c, l) => { const bars = [...Array(n)].map((_, i) => add(v ? { left: i * 1920 / n + 'px', top: 0, width: 1920 / n + 1 + 'px', height: '1080px', background: c } : { left: 0, top: i * 1080 / n + 'px', width: '1920px', height: 1080 / n + 1 + 'px', background: c }));
        const ax = v ? 'scaleY' : 'scaleX', o = v ? ['50% 100%', '50% 0%'] : ['0% 50%', '100% 50%'], st = hf * .5 / n, d = hf * .5 - (l ? 0 : hf * .05);
        tl.fromTo(bars, { [ax]: 0, transformOrigin: o[0] }, { [ax]: 1, duration: d, ease: 'power4.inOut', stagger: st }, l * hf * .1).set(bars, { transformOrigin: o[1] }, hf).to(bars, { [ax]: 0, duration: d, ease: 'power4.inOut', stagger: st }, hf + (l ? 0 : hf * .1)); });
    } else if (k === 'iris') {
      [B, A].forEach((c, l) => { const e = add({ left: '960px', top: '540px', width: '2300px', height: '2300px', margin: '-1150px', borderRadius: '50%', background: c }); tl.fromTo(e, { scale: 0 }, { scale: 1, duration: hf * .8, ease: 'expo.inOut' }, l * hf * .15).to(e, { yPercent: -100, duration: hf * .85, ease: 'expo.in' }, hf + (l ? 0 : hf * .12)); });
    } else {
      const P = (y, b) => `M0 1080 V${y} Q480 ${y - b} 960 ${y} T1920 ${y} V1080 Z`, Q = (y, b) => `M0 0 V${y} Q480 ${y + b} 960 ${y} T1920 ${y} V0 Z`, e = add({ inset: 0 });
      e.innerHTML = [B, A].map(c => `<svg viewBox="0 0 1920 1080" style="position:absolute;inset:0;width:1920px;height:1080px;overflow:visible"><path d="${P(1080, 0)}" style="fill:${c}"/></svg>`).join('');
      e.querySelectorAll('path').forEach((p, l) => { const o = { b: 0, y: 1080 }, dr = fn => () => p.setAttribute('d', fn(o.y, o.b)), s = l * hf * .15;
        tl.to(o, { y: 0, duration: hf - s, ease: 'power3.inOut', onUpdate: dr(P) }, s).to(o, { b: 260, duration: (hf - s) / 2, yoyo: true, repeat: 1, ease: 'sine.inOut' }, s);
        const q = { b: 0, y: 1080 }, dq = () => p.setAttribute('d', Q(q.y, q.b)); tl.to(q, { y: 0, duration: hf * .9, ease: 'power3.inOut', onUpdate: dq }, hf + (l ? 0 : hf * .1)).to(q, { b: 260, duration: hf * .45, yoyo: true, repeat: 1, ease: 'sine.inOut' }, hf + (l ? 0 : hf * .1)); });
    }
    // seek exactly through both halves, so a random frame equals the same frame of a full render
    return { update(t) { const x = t - t0, on = x >= 0 && x <= tl.duration() + .02; w.style.visibility = on ? 'visible' : 'hidden'; if (on) { tl.seek(0, false); tl.seek(Math.min(x, hf * .999), false); if (x >= hf) tl.seek(x, false); } } };
  };

  // gsap: any scene of your own. {html, css, tl:[{do:"from|to|fromTo|set", sel, vars, from, at}]} — `at` accepts "w:12"
  M.gsap = (it, w) => {
    const id = 'g' + Math.random().toString(36).slice(2), e = box(it, w); e.id = id; if (!it.w) Object.assign(e.style, { width: '1920px', height: '1080px' });
    e.innerHTML = (it.css ? `<style>${it.css.replace(/(^|})\s*([^{}@]+){/g, (_, a, s) => `${a} ${s.split(',').map(x => `#${id} ${x.trim()}`).join(',')} {`)}</style>` : '') + it.html;
    const tl = gsap.timeline({ paused: true });
    for (const s of it.tl) { const el = e.querySelectorAll(s.sel), at = Math.max(0, (s.at ?? it.at) - it.at), v = { ...s.vars }; if (v.split) { const k = v.split; delete v.split; const t = new SplitText(el, { type: k === 'chars' ? 'words,chars' : k })[k]; s.do === 'fromTo' ? tl.fromTo(t, s.from, v, at) : tl[s.do || 'from'](t, v, at); } else s.do === 'fromTo' ? tl.fromTo(el, s.from, v, at) : tl[s.do || 'from'](el, v, at); }
    return seek(it, tl);
  };

  // lottie: {data:{…} | src:"file.json" (path inside JOB), x,y,w,h, speed, loop}
  M.lottie = (it, w) => {
    const e = box(it, w); let a;
    const ready = (async () => { const d = it.data || await (await fetch(it.url)).json(); a = lottie.loadAnimation({ container: e, renderer: 'svg', loop: false, autoplay: false, animationData: d }); if (!a.isLoaded) await new Promise(r => a.addEventListener('DOMLoaded', r)); })();
    return { ready, update(t) { const n = a.totalFrames, f = (t - it.at) * a.frameRate * (it.speed ?? 1); a.goToAndStop(it.loop === false ? Math.min(f, n - .01) : f % n, true); } };
  };

  // rive: {src:"file.riv", artboard, animation, x,y,w,h, speed}: linear animations (state machines need live input)
  M.rive = (it, w) => {
    const c = document.createElement('canvas'); c.width = (it.w ?? 800) * 2; c.height = (it.h ?? 800) * 2; Object.assign(c.style, { width: '100%', height: '100%' }); box({ w: 800, h: 800, ...it }, w).appendChild(c); let r;
    rive.RuntimeLoader.setWasmUrl('vendor/rive.wasm');
    const ready = new Promise((ok, no) => { r = new rive.Rive({ src: it.url, canvas: c, artboard: it.artboard, animations: it.animation, autoplay: false, onLoad: () => ok(), onLoadError: e => no(new Error('rive: ' + JSON.stringify(e))) }); });
    return { ready, update(t) { const n = it.animation || r.animationNames[0]; r.scrub(n, (t - it.at) * (it.speed ?? 1)); r.drawFrame?.(); } };
  };
})();
