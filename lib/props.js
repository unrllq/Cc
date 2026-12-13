// PROPS kit — three.js r160 loader for Serhii's 3D prop library.
// Every model is metric (1 unit = 1 m), Y-up, standing on y=0, centered on X/Z
// (characters & fps_arms are kept as authored — see catalog "normalized").
//
//   import { loadProp, loadPart, playAnim, catalog } from './lib/props.js';
//   const cone = await loadProp('traffic_cone');                 // real size
//   const bag  = await loadProp('handbag', { height: 1.2 });     // rescale to 1.2 m tall
//   const rita = await loadProp('rita'); playAnim(rita, 'Door Cycle'); // in loop: rita.mixer.update(dt)
//   const beam = await loadPart('concrete_kit', 'SM_ConcreteBeam_50x50x400cm_A'); // one piece of a kit
//
// Single-file HTML: put base64 data URIs in window.PROPS_EMBED = { id: 'data:model/gltf-binary;base64,...' }
// (tools/props.py embed …) — then loadProp uses them and needs no files/server.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

// override: globalThis.PROPS_BASE = 'https://cdn.jsdelivr.net/gh/unrllq/cc@props/' (models straight from CDN)
const KIT_BASE = globalThis.PROPS_BASE || new URL('../', import.meta.url).href;
const loader = new GLTFLoader();
const cache = new Map();
let _catalog = null;

export async function catalog(base = KIT_BASE) {
  if (_catalog) return _catalog;
  if (globalThis.PROPS_CATALOG) return (_catalog = globalThis.PROPS_CATALOG);
  _catalog = await (await fetch(new URL('catalog.json', base))).json();
  return _catalog;
}

export async function entry(id, base = KIT_BASE) {
  const c = await catalog(base);
  const e = c.props.find(p => p.id === id);
  if (!e) throw new Error(`prop "${id}" not in catalog`);
  return e;
}

async function loadGLTF(id, base) {
  if (cache.has(id)) return cache.get(id);
  const emb = globalThis.PROPS_EMBED && globalThis.PROPS_EMBED[id];
  const url = emb || new URL((await entry(id, base)).file, base).href;
  const p = loader.loadAsync(url);
  cache.set(id, p);
  return p;
}

function fit(obj, o) {
  if (!o.height && !o.maxSize && !o.width) return;
  const box = new THREE.Box3().setFromObject(obj);
  const s = box.getSize(new THREE.Vector3());
  const k = o.height ? o.height / s.y : o.width ? o.width / s.x : o.maxSize / Math.max(s.x, s.y, s.z);
  obj.scale.multiplyScalar(k);
}

/** Load a prop. opts: {height|width|maxSize, castShadow=true, receiveShadow=true, ground=false, base}
 *  ground:true re-centres on X/Z and puts the lowest point on y=0 (useful for characters). */
export async function loadProp(id, opts = {}) {
  const gltf = await loadGLTF(id, opts.base || KIT_BASE);
  const src = gltf.scene;
  const object = SkeletonUtils.clone(src);
  object.name = id;
  object.traverse(n => {
    if (n.isMesh) { n.castShadow = opts.castShadow ?? true; n.receiveShadow = opts.receiveShadow ?? true; }
  });
  const wrap = new THREE.Group(); wrap.name = id + '_root'; wrap.add(object);
  fit(wrap, opts);
  if (opts.ground) {
    wrap.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(wrap); const c = b.getCenter(new THREE.Vector3());
    object.position.x -= c.x / wrap.scale.x; object.position.z -= c.z / wrap.scale.z; object.position.y -= b.min.y / wrap.scale.y;
  }
  wrap.userData.prop = { id, animations: gltf.animations };
  wrap.animations = gltf.animations;
  if (gltf.animations.length) wrap.mixer = new THREE.AnimationMixer(object);
  return wrap;
}

/** Play an animation clip by name (or index). Returns the AnimationAction. Call prop.mixer.update(dt) every frame. */
export function playAnim(prop, clip = 0, { loop = true, fade = 0.2 } = {}) {
  if (!prop.mixer) return null;
  const c = typeof clip === 'number' ? prop.animations[clip] : prop.animations.find(a => a.name === clip || a.name.includes(clip));
  if (!c) throw new Error('no clip ' + clip + ' in ' + prop.name);
  const a = prop.mixer.clipAction(c);
  a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce); a.clampWhenFinished = !loop;
  prop.mixer.stopAllAction(); a.reset().fadeIn(fade).play();
  return a;
}

/** Pull one named node (and its children) out of a kit model, re-centred and standing on y=0. */
export async function loadPart(kitId, nodeName, opts = {}) {
  const gltf = await loadGLTF(kitId, opts.base || KIT_BASE);
  let node = null;
  gltf.scene.traverse(n => { if (!node && (n.name === nodeName || n.name === nodeName + '.mo')) node = n; });
  if (!node) gltf.scene.traverse(n => { if (!node && n.name.startsWith(nodeName)) node = n; });
  if (!node) throw new Error(`part "${nodeName}" not in ${kitId}`);
  gltf.scene.updateMatrixWorld(true);
  const part = node.clone(true);
  node.matrixWorld.decompose(part.position, part.quaternion, part.scale);
  const g = new THREE.Group(); g.add(part); g.name = nodeName;
  g.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(g); const c = b.getCenter(new THREE.Vector3());
  part.position.x -= c.x; part.position.z -= c.z; part.position.y -= b.min.y;
  part.traverse(n => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
  fit(g, opts);
  return g;
}

/** Find props: search('money'), search({cat:'crime'}), search({tag:'ретро'}) */
export async function search(q, base = KIT_BASE) {
  const c = await catalog(base);
  if (typeof q === 'string') { const s = q.toLowerCase(); return c.props.filter(p => (p.id + ' ' + p.tags.join(' ') + ' ' + p.ru).toLowerCase().includes(s)); }
  return c.props.filter(p => (!q.cat || p.cat === q.cat) && (!q.tag || p.tags.includes(q.tag)));
}

/** Quick studio lighting + env map for a scene (returns the lights). */
export async function studioLights(scene, renderer, { env = 1, key = 2.2, shadows = true } = {}) {
  const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = env;
  const k = new THREE.DirectionalLight(0xffffff, key); k.position.set(3, 6, 4);
  if (shadows) { k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.bias = -0.0005; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }
  const r = new THREE.DirectionalLight(0x9fb4ff, 0.8); r.position.set(-4, 3, -3);
  scene.add(k, r);
  return { key: k, rim: r };
}

/** Fit a camera to an object (frames its bounding sphere). */
export function frame(camera, obj, { az = 35, el = 18, pad = 1.15, target } = {}) {
  const b = new THREE.Box3().setFromObject(obj); const sph = b.getBoundingSphere(new THREE.Sphere());
  const t = target || sph.center;
  const d = sph.radius * pad / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2));
  const a = THREE.MathUtils.degToRad(az), e = THREE.MathUtils.degToRad(el);
  camera.position.set(t.x + d * Math.cos(e) * Math.sin(a), t.y + d * Math.sin(e), t.z + d * Math.cos(e) * Math.cos(a));
  camera.near = d / 100; camera.far = d * 100; camera.updateProjectionMatrix();
  camera.lookAt(t);
  return { center: t, radius: sph.radius, dist: d };
}
export { THREE };
