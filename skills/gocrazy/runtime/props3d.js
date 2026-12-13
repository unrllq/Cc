/* GOCRAZY · prop3d — real 3D props (Sergey's props kit, three.js) rendered per frame inside the same shot.
   Screen-space authoring: x, y = centre on the 1920×1080 stage (px), size = longest side on screen (px); characters (clip/character:true): size = height.
   {type:'prop3d', at, until, fov, exposure, env, key, light:[x,y,z],
    props:[{id, at, x, y, size, rot:[x,y,z], motion:'pop'|'drop'|'fall'|'spin'|'float'|'fly'|'none', dur, spin, z,
            clip, animSpeed, part, exitAt, exit:'shrink'|'drop'|'fly', seed}],
    rain:{id|ids:[], count, size:[min,max], at, dur, seed} } */
(() => {
  const S = window.STUDIO, M = S.mods;
  const { clamp, lerp, E, h } = S;
  const D = 10; // camera distance, m
  const bounce = p => { const n = 7.5625, d = 2.75;
    if (p < 1 / d) return n * p * p; if (p < 2 / d) return n * (p -= 1.5 / d) * p + 0.75;
    if (p < 2.5 / d) return n * (p -= 2.25 / d) * p + 0.9375; return n * (p -= 2.625 / d) * p + 0.984375; };

  M.prop3d = (it, wrap) => {
    const cv = h('canvas', '', { position: 'absolute', inset: 0, width: '1920px', height: '1080px' });
    wrap.appendChild(cv);
    const fov = it.fov ?? 30, visH = 2 * D * Math.tan((fov * Math.PI) / 360), PX = 1080 / visH; // px per metre at z=0
    // expand rain into individual falling props
    const list = [...(it.props || [])];
    if (it.rain) {
      const r = it.rain, R = S.rng(r.seed || 11), ids = r.ids || [r.id], n = r.count ?? 24, dur = r.dur ?? 3.5, at = r.at ?? it.at;
      const sz = r.size || [120, 220];
      for (let i = 0; i < n; i++) list.push({ id: ids[i % ids.length], at: at + R() * (r.spread ?? 1.6), x: 80 + R() * 1760, y: 540,
        size: lerp(sz[0], sz[1], R()), motion: 'fall', dur: dur * lerp(0.8, 1.25, R()), z: (R() - 0.5) * 300, seed: i * 7 + 3,
        rot: [R() * 360, R() * 360, R() * 360] });
    }
    const st = { objs: [], ok: false };
    const ready = (async () => {
      const THREE = await import('three');
      const P = await import('props');
      globalThis.PROPS_BASE = location.origin + '/__kit/';
      const r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, preserveDrawingBuffer: true });
      r.setPixelRatio(window.devicePixelRatio || 1);
      r.setSize(1920, 1080, false);
      r.setClearColor(0x000000, 0);
      r.outputColorSpace = THREE.SRGBColorSpace;
      r.toneMapping = THREE.ACESFilmicToneMapping;
      r.toneMappingExposure = it.exposure ?? 1.0;
      const scene = new THREE.Scene();
      const cam = new THREE.PerspectiveCamera(fov, 1920 / 1080, 0.1, 200);
      cam.position.set(0, 0, D); cam.lookAt(0, 0, 0);
      await P.studioLights(scene, r, { env: it.env ?? 1, key: it.key ?? 2.2, shadows: false });
      const rim = new THREE.DirectionalLight(0xffffff, it.rim ?? 1.2); rim.position.set(-4, 3, -3); scene.add(rim);
      for (const p of list) {
        const size = (p.size ?? 300) / PX;
        // rigged characters: scale by height (bbox of skinned meshes is unreliable); props: by longest side
        const fitBy = p.clip || p.character ? { height: size, ground: true } : { maxSize: size };
        const obj = p.part ? await P.loadPart(p.id, p.part, fitBy) : await P.loadProp(p.id, fitBy);
        if (p.clip || p.character) {          // skinned: measure the posed mesh precisely and rescale to exact height
          if (obj.mixer && p.clip) { const cl = obj.animations.find(a => a.name === p.clip || a.name.includes(p.clip)) || obj.animations[0]; obj.mixer.clipAction(cl).play(); obj.mixer.setTime(0); }
          obj.updateMatrixWorld(true);
          const hb = new THREE.Box3().setFromObject(obj, true).getSize(new THREE.Vector3()).y;
          if (hb > 0) obj.scale.multiplyScalar(size / hb);
          obj.updateMatrixWorld(true);
        }
        const box = new THREE.Box3().setFromObject(obj, true), c = box.getCenter(new THREE.Vector3());
        const pivot = new THREE.Group();
        obj.position.sub(c); pivot.add(obj); scene.add(pivot);
        let action = null;
        if (p.clip && obj.mixer) {
          const clip = obj.animations.find(a => a.name === p.clip || a.name.includes(p.clip)) || obj.animations[0];
          action = obj.mixer.clipAction(clip); action.play();
        }
        const R = S.rng(p.seed || 1);
        st.objs.push({ p, pivot, obj, action, spinV: [lerp(30, 90, R()), lerp(40, 120, R()), lerp(10, 50, R())] });
      }
      Object.assign(st, { THREE, r, scene, cam, ok: true });
    })();
    const deg = Math.PI / 180;
    return {
      ready,
      update(t) {
        if (!st.ok) return;
        for (const o of st.objs) {
          const p = o.p, lt = t - (p.at ?? it.at), base = p.rot || [0, 0, 0];
          let x = p.x ?? 960, y = p.y ?? 540, z = p.z ?? 0, s = 1, rx = base[0], ry = base[1], rz = base[2];
          const m = p.motion || 'pop', dur = p.dur;
          if (lt < 0) { o.pivot.visible = false; continue; }
          o.pivot.visible = true;
          if (m === 'pop' || m === 'spin' || m === 'float') s = E.outBack(clamp(lt / 0.55));
          if (m === 'drop') {
            const q = clamp(lt / (dur ?? 1.1)), b = bounce(q);
            y = y - (1 - b) * 900; const k = 1 - E.out3(q);
            rx += k * 160; ry += k * 90; rz += k * 50;
          } else if (m === 'fall') {
            const q = lt / (dur ?? 4); y = lerp(-260, 1340, q);
            rx += o.spinV[0] * lt; ry += o.spinV[1] * lt; rz += o.spinV[2] * lt;
            if (q > 1.05) o.pivot.visible = false;
          } else if (m === 'float') {
            y += Math.sin(lt * 1.8 + (p.seed || 0)) * 14; ry += Math.sin(lt * 0.7) * 22; rx += Math.sin(lt * 1.1) * 6;
          } else if (m === 'fly') {
            const q = E.outExpo(clamp(lt / (dur ?? 1.0))); z = lerp(-3500, z, q); const k = 1 - q;
            rx += k * 220; ry += k * 140;
          }
          ry += (p.spin ?? (m === 'spin' ? 60 : 0)) * lt;
          if (p.exitAt != null && t >= p.exitAt) {
            const q = clamp((t - p.exitAt) / 0.5);
            if ((p.exit || 'shrink') === 'shrink') s *= 1 - E.inOut3(q);
            else if (p.exit === 'drop') { y += E.in3(q) * 1300; rx += q * 120; }
            else if (p.exit === 'fly') z += E.in3(q) * 1200;
          }
          o.pivot.position.set((x - 960) / PX, (540 - y) / PX, z / PX);
          o.pivot.rotation.set(rx * deg, ry * deg, rz * deg);
          o.pivot.scale.setScalar(Math.max(s, 1e-4));
          if (o.action) o.obj.mixer.setTime(lt * (p.animSpeed ?? 1));
        }
        st.r.render(st.scene, st.cam);
      },
    };
  };
})();
