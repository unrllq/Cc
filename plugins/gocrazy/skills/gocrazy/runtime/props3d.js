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

  // one WebGL context shared by every prop3d layer (Chrome keeps ~16 live contexts; long episodes have more layers)
  let shared = null;
  const getRenderer = THREE => shared ||= (() => {
    const r = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), alpha: true, antialias: true, preserveDrawingBuffer: true });
    r.setPixelRatio(window.devicePixelRatio || 1);
    r.setSize(1920, 1080, false);
    r.setClearColor(0x000000, 0);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    return r;
  })();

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
      const r = getRenderer(THREE);
      cv.width = r.domElement.width; cv.height = r.domElement.height;
      const scene = new THREE.Scene();
      const cam = new THREE.PerspectiveCamera(fov, 1920 / 1080, 0.1, 200);
      cam.position.set(0, 0, D); cam.lookAt(0, 0, 0);
      await P.studioLights(scene, r, { env: it.env ?? 1, key: it.key ?? 2.2, shadows: false });
      const rim = new THREE.DirectionalLight(it.rimColor ?? 0xffffff, it.rim ?? 1.2); rim.position.set(-4, 3, -3); scene.add(rim);
      for (const L of it.lights || []) {           // extra coloured lights: {color, intensity, pos:[x,y,z], flash: Hz}
        const l = new THREE.PointLight(L.color ?? '#ff0000', L.intensity ?? 40, 0, 1.6); l.position.set(...(L.pos || [3, 2, 4])); l.userData = L; scene.add(l);
        (st.lights ||= []).push(l);
      }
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
        // pose: "down" lowers T-pose arms (mixamo / UE rigs); bones: {name: [x,y,z] deg} added on top every frame
        const bones = {};
        if (p.pose === 'down') Object.assign(bones, { 'mixamorig:LeftArm': [0, 0, -100], 'mixamorig:RightArm': [0, 0, 100],
          'mixamorig:LeftForeArm': [0, 0, -8], 'mixamorig:RightForeArm': [0, 0, 8] });
        Object.assign(bones, p.bones || {});
        const bl = [];
        obj.traverse(n => { if (bones[n.name]) bl.push({ n, r: bones[n.name], q0: n.quaternion.clone() }); });
        const R = S.rng(p.seed || 1);
        if (p.hide) obj.traverse(n => { if (n.isMesh && [].concat(p.hide).some(h => n.name.includes(h))) n.visible = false; });
        if (p.tint) obj.traverse(n => { if (n.isMesh) { const ms = Array.isArray(n.material) ? n.material : [n.material];
          n.material = ms.map(m => { const c = m.clone(); c.color = new THREE.Color(p.tint); c.map = p.keepMap ? m.map : null; c.roughness = p.rough ?? 0.6; c.metalness = 0; return c; });
          if (n.material.length === 1) n.material = n.material[0]; } });
        st.objs.push({ p, pivot, obj, action, bl, spinV: [lerp(30, 90, R()), lerp(40, 120, R()), lerp(10, 50, R())] });
      }
      Object.assign(st, { THREE, r, scene, cam, ok: true });
    })();
    const deg = Math.PI / 180;
    const ctx2d = () => cv.getContext('2d');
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
          if (o.action) o.obj.mixer.setTime((p.animT0 ?? 0) + lt * (p.animSpeed ?? 1));
          for (const b of o.bl) {                    // pose offsets on top of the animation / bind pose
            if (!o.action) b.n.quaternion.copy(b.q0);
            b.n.quaternion.multiply(new st.THREE.Quaternion().setFromEuler(new st.THREE.Euler(b.r[0] * deg, b.r[1] * deg, b.r[2] * deg)));
          }
        }
        for (const l of st.lights || []) { const L = l.userData; if (L.flash) l.intensity = (L.intensity ?? 40) * (Math.sin(t * L.flash * 2 * Math.PI + (L.phase ?? 0)) > 0 ? 1 : 0.08); }
        st.r.toneMappingExposure = it.exposure ?? 1.0;
        st.r.render(st.scene, st.cam);
        ctx2d().clearRect(0, 0, cv.width, cv.height);
        ctx2d().drawImage(st.r.domElement, 0, 0);
      },
    };
  };
})();
