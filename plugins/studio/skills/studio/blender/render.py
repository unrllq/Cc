"""UNRL STUDIO — Blender renderer for baked.glb + cam.json.
python render.py WORK [--samples 24] [--stage none|studio|neon] [--scale 1.0] [--device auto|cpu] [--blend out.blend] [--fbx out.fbx]"""
import argparse, json, math, os, sys, time
import bpy
from mathutils import Matrix, Vector

ap = argparse.ArgumentParser()
ap.add_argument('work'); ap.add_argument('--samples', type=int, default=24); ap.add_argument('--stage', default='auto')
ap.add_argument('--scale', type=float, default=1.0); ap.add_argument('--device', default='auto')
ap.add_argument('--engine', default='cycles', choices=['cycles', 'eevee']); ap.add_argument('--raw', default='raw'); ap.add_argument('--blend'); ap.add_argument('--fbx'); ap.add_argument('--no-render', action='store_true')
a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:])
W = os.path.abspath(a.work)
meta = json.load(open(os.path.join(W, 'cam.json')))
cams, opts = meta['cams'], meta['opts']
log = lambda *x: print('[blender]', *x, flush=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.fps = meta['fps']
bpy.ops.import_scene.gltf(filepath=os.path.join(W, 'baked.glb'), guess_original_bind_pose=False)
C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))      # three (Y up) -> blender (Z up)
P = lambda v: C @ Vector(v)
sc.frame_start, sc.frame_end = 0, len(cams) - 1

# ── materials ──
def setin(b, name, v):
    if name in b.inputs:
        b.inputs[name].default_value = v

def tweak(m):
    if not m.use_nodes:
        return
    nt, n = m.node_tree, m.name
    b = next((x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'), None)
    if not b:
        return
    L = nt.links
    if 'Skin' in n:
        setin(b, 'Subsurface Weight', .13); setin(b, 'Subsurface Radius', (1.0, .32, .16)); setin(b, 'Subsurface Scale', .008)
        setin(b, 'Roughness', .46); setin(b, 'Coat Weight', .08); setin(b, 'Coat Roughness', .32)
        setin(b, 'Metallic', 0.0); setin(b, 'Specular IOR Level', .42)
        for s in ('Roughness', 'Metallic'):
            for l in list(b.inputs[s].links): L.remove(l)
        tex, bump = nt.nodes.new('ShaderNodeTexNoise'), nt.nodes.new('ShaderNodeBump')      # pores
        crd = nt.nodes.new('ShaderNodeTexCoord'); L.new(crd.outputs['UV'], tex.inputs['Vector'])
        tex.inputs['Scale'].default_value = 620; tex.inputs['Detail'].default_value = 3
        bump.inputs['Strength'].default_value = .07; bump.inputs['Distance'].default_value = .0006
        L.new(tex.outputs[0], bump.inputs['Height'])
        if b.inputs['Normal'].links:
            L.new(b.inputs['Normal'].links[0].from_socket, bump.inputs['Normal'])
        L.new(bump.outputs[0], b.inputs['Normal'])
    elif 'Cornea' in n or 'Tearline' in n:                       # wet clear layer: only the highlight is visible
        out = next(x for x in nt.nodes if x.type == 'OUTPUT_MATERIAL')
        tr, gl, mx, fr = (nt.nodes.new(t) for t in ('ShaderNodeBsdfTransparent', 'ShaderNodeBsdfGlossy', 'ShaderNodeMixShader', 'ShaderNodeFresnel'))
        gl.inputs['Roughness'].default_value = .03; fr.inputs['IOR'].default_value = 1.38
        L.new(fr.outputs[0], mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(gl.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], out.inputs['Surface'])
    elif 'Eye_R' in n or 'Eye_L' in n:
        setin(b, 'Roughness', .22)
        for l in list(b.inputs['Alpha'].links): L.remove(l)
        setin(b, 'Alpha', 1.0)
    elif 'Hair' in n or n.startswith('obj_default'):
        for s in ('Roughness', 'Metallic'):
            for l in list(b.inputs[s].links): L.remove(l)
        setin(b, 'Roughness', .36); setin(b, 'Metallic', 0.0); setin(b, 'Anisotropic', .65); setin(b, 'Specular IOR Level', .55)
        setin(b, 'Sheen Weight', .12); setin(b, 'Sheen Roughness', .4)
    elif 'Lash' in n or 'lash' in n:
        setin(b, 'Roughness', .7)

for m in bpy.data.materials:
    tweak(m)
for o in bpy.data.objects:
    if o.type == 'MESH':
        names = ' '.join(s.material.name for s in o.material_slots if s.material)
        if 'Occlusion' in names or 'Scalp' in names:
            o.hide_render = True
        if any(k in names for k in ('Cornea', 'Tearline', 'Lash', 'lash')):
            o.visible_shadow = False
        if 'Hair' not in names and 'lash' not in names.lower():
            for poly in o.data.polygons:
                poly.use_smooth = True

# ── light: the same presets as the old engine, but as real soft boxes ──
lights = []
for k, l in enumerate(cams[0]['L']):
    d = bpy.data.lights.new(f'L{k}', 'AREA'); d.shape = 'DISK'
    d.size = [1.1, 1.8, .7, .7][min(k, 3)]; d.color = l['c']
    d.energy = l['i'] * [21, 15, 40, 40][min(k, 3)] * (meta['exposure'] or 1)
    o = bpy.data.objects.new(f'L{k}', d); sc.collection.objects.link(o); lights.append(o)

def aim_lights(c):
    for o, l in zip(lights, c['L']):
        t = P(c['head']) if not meta['floor'] else P(l['t']) + Vector((0, 0, .15))
        d = (P(l['p']) - P(l['t'])).normalized()
        o.location = t + d * 2.4
        o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()

w = bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True
nt = w.node_tree; bg = next(x for x in nt.nodes if x.type == 'BACKGROUND')
if meta['hemi']:                                                 # sky / ground tint from the preset
    top, bot, k = meta['hemi'][:3]
    tc, sep, ramp = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeMapRange')
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    ramp.inputs[1].default_value = -1
    ci = [s for s in mix.inputs if s.type == 'RGBA']
    ci[0].default_value = (*bot, 1); ci[1].default_value = (*top, 1)
    nt.links.new(tc.outputs['Generated'], sep.inputs[0]); nt.links.new(sep.outputs[2], ramp.inputs[0]); nt.links.new(ramp.outputs[0], mix.inputs[0])
    nt.links.new(next(s for s in mix.outputs if s.type == 'RGBA'), bg.inputs[0]); bg.inputs[1].default_value = k * .3

# ── stage ──
def mat(name, col, rough=.5, metal=0, emit=0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
    setin(b, 'Base Color', (*col, 1)); setin(b, 'Roughness', rough); setin(b, 'Metallic', metal)
    if emit:
        setin(b, 'Emission Color', (*col, 1)); setin(b, 'Emission Strength', emit)
    return m

chroma = opts.get('bg') == 'green'
stage = opts.get('stage') or a.stage
if stage == 'auto':                                               # dark backgrounds become a real room, pictures and light ones stay
    stage = 'neon' if opts.get('bg') in ('purple', 'dark') else 'none'
if chroma or not meta['floor']:
    stage = 'none'
floor = None
rim = [cams[0]['L'][i]['c'] for i in (2, 3)] if len(cams[0]['L']) > 3 else [(1, .1, .3), (.1, .6, 1)]
if meta['floor'] and not chroma:
    bpy.ops.mesh.primitive_circle_add(vertices=96, radius=7, fill_type='NGON'); fl = bpy.context.object; fl.name = 'Floor'; floor = fl
    if stage == 'none':
        fl.is_shadow_catcher = True
    else:
        fl.data.materials.append(mat('Floor', (.012, .011, .016) if stage == 'neon' else (.10, .10, .11), .16 if stage == 'neon' else .4))
if stage != 'none':
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=7, depth=6, end_fill_type='NOTHING', location=(0, 0, 3)); wall = bpy.context.object
    wall.data.materials.append(mat('Wall', (.03, .02, .04) if stage == 'neon' else (.13, .13, .15), .75))
    if stage == 'neon':
        for k in range(22):                                       # ring of neon tubes, so every camera angle has depth
            ang = 2 * math.pi * (k + .5) / 22; h = [2.9, 1.7, 3.6][k % 3]
            bpy.ops.mesh.primitive_cylinder_add(radius=.022, depth=h, location=(math.cos(ang) * 5.6, math.sin(ang) * 5.6, h / 2 + .15))
            bpy.context.object.data.materials.append(mat(f'Tube{k}', rim[k % 2], emit=7))

# ── camera ──
cd = bpy.data.cameras.new('Cam'); cam = bpy.data.objects.new('Cam', cd); sc.collection.objects.link(cam); sc.camera = cam
cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 24; cd.clip_start = .01
cd.dof.use_dof = not chroma; cd.dof.aperture_fstop = float(opts.get('fstop', 2.0)); cd.dof.aperture_blades = 7
def aim(c):
    if floor: floor.location.z = c.get('low', 0)
    m = c['m']; cam.matrix_world = C @ Matrix([[m[r + 4 * k] for k in range(4)] for r in range(4)])
    cd.angle_y = math.radians(c['fov']); cd.dof.focus_distance = max(.05, c['focus'] - .02); aim_lights(c)

# ── render settings ──
r = sc.render; r.engine = 'CYCLES'; cy = sc.cycles
r.resolution_x, r.resolution_y, r.resolution_percentage = meta['W'], meta['H'], int(round(a.scale * 100))
r.film_transparent = stage == 'none'; r.use_persistent_data = True
r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.image_settings.compression = 15
cy.samples = a.samples; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .04; cy.use_denoising = True
cy.max_bounces = 5; cy.diffuse_bounces = 2; cy.glossy_bounces = 2; cy.transmission_bounces = 2; cy.transparent_max_bounces = 14
cy.sample_clamp_indirect = 4; cy.caustics_reflective = cy.caustics_refractive = False
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - High Contrast'
sc.view_settings.exposure = math.log2(float(opts.get('exposure', 1) or 1)) + .35
if a.engine == 'eevee':
    r.engine = next(e for e in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT') if e in [i.identifier for i in r.bl_rna.properties['engine'].enum_items] or e == 'BLENDER_EEVEE')
    sc.eevee.taa_render_samples = a.samples; sc.eevee.use_raytracing = False
dev = 'CPU'
if a.device == 'auto' and a.engine == 'cycles':
    pr = bpy.context.preferences.addons['cycles'].preferences if 'cycles' in bpy.context.preferences.addons else None
    for t in ('OPTIX', 'CUDA', 'HIP', 'METAL', 'ONEAPI') if pr else ():
        try:
            pr.compute_device_type = t; pr.get_devices()
            g = [d for d in pr.devices if d.type == t]
            if g:
                for d in pr.devices: d.use = d.type == t
                cy.device = 'GPU'; dev = t; break
        except TypeError:
            continue
log(f'Blender {bpy.app.version_string}, {a.engine} на {dev}, {a.samples} сэмплов, сцена: {stage}, {r.resolution_x}x{r.resolution_y} @{r.resolution_percentage}%')

if a.blend:                                                       # full project for hand work: camera and focus keyed on every frame
    for k, c in enumerate(cams):
        aim(c)
        for ob, pr_ in ((cam, 'location'), (cam, 'rotation_euler'), (cd, 'lens'), (cd.dof, 'focus_distance')):
            ob.keyframe_insert(pr_, frame=k)
    bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a.blend)); log('проект:', a.blend)
if a.fbx:
    bpy.ops.export_scene.fbx(filepath=os.path.abspath(a.fbx), object_types={'ARMATURE', 'MESH', 'EMPTY'}, add_leaf_bones=False, bake_anim_use_all_actions=False, bake_anim_use_nla_strips=False, path_mode='COPY', embed_textures=True); log('FBX:', a.fbx)
if a.no_render:
    sys.exit()
os.makedirs(os.path.join(W, a.raw), exist_ok=True); t0 = time.time(); done = 0
for k, c in enumerate(cams):
    f = os.path.join(W, a.raw, f"f{c['i']:05d}.png")
    if os.path.exists(f):                                         # an interrupted render continues where it stopped
        continue
    sc.frame_set(k); aim(c); r.filepath = f[:-4] + '.tmp.png'; bpy.ops.render.render(write_still=True); os.replace(r.filepath, f)
    done += 1; el = time.time() - t0
    if done <= 2 or done % 10 == 0:
        log(f'кадр {k + 1}/{len(cams)}  {el / done:.1f} с/кадр  осталось ~{el / done * (len(cams) - k - 1) / 60:.0f} мин')
log('кадры готовы')
