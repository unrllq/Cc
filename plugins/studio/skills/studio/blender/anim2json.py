"""FBX / BVH / GLB with a humanoid skeleton -> json with world rotations per role (Y up). python anim2json.py in out.json"""
import json, re, sys
import bpy
from mathutils import Matrix
src, out = sys.argv[1:3]
bpy.ops.wm.read_factory_settings(use_empty=True)
ext = src.lower().rsplit('.', 1)[-1]
if ext == 'bvh':
    bpy.ops.import_anim.bvh(filepath=src, use_fps_scale=False, update_scene_fps=True, update_scene_duration=True)
elif ext == 'fbx':
    bpy.ops.import_scene.fbx(filepath=src, automatic_bone_orientation=False)
else:
    bpy.ops.import_scene.gltf(filepath=src, guess_original_bind_pose=False)
sc = bpy.context.scene
arms = [o for o in bpy.data.objects if o.type == 'ARMATURE' and o.animation_data and o.animation_data.action] or sys.exit('в файле нет скелета с анимацией')
arm = max(arms, key=lambda o: len(o.data.bones))
S = {'Hips': r'hips?$|pelvis$|root$', 'Spine': r'spine_?0?1?$|waist$|spine$', 'Spine1': r'spine_?0?(1|2)$|chest$', 'Spine2': r'spine_?0?(2|3)$|upperchest$|spine4$', 'Neck': r'neck_?0?1?$', 'Head': r'head$'}
for s, rx in (('Left', r'(left|l_|_l$|\.l$|^l)'), ('Right', r'(right|r_|_r$|\.r$|^r)')):
    S |= {s + 'Shoulder': (rx, r'shoulder|clavicle|collar'), s + 'Arm': (rx, r'upper_?arm|(left|right)arm$|uparm'), s + 'ForeArm': (rx, r'fore_?arm|lower_?arm|elbow'), s + 'Hand': (rx, r'hand$|wrist|hand[_.](l|r)$'),
          s + 'UpLeg': (rx, r'up_?leg|thigh|upper_?leg|hip$'), s + 'Leg': (rx, r'(left|right)leg$|calf|shin|lower_?leg|knee'), s + 'Foot': (rx, r'foot$|ankle|foot[_.](l|r)$'), s + 'ToeBase': (rx, r'toe')}
names = [b.name for b in arm.data.bones if b.name]
key = lambda n: re.sub(r'\s+', '', n.split(':')[-1]).lower()
roles, used = {}, set()
CC = {'hip': 'Hips', 'waist': 'Spine', 'spine01': 'Spine1', 'spine02': 'Spine2', 'necktwist01': 'Neck', 'head': 'Head'}                      # Character Creator / Adriana herself (Cascadeur round trip)
for a, s in (('l', 'Left'), ('r', 'Right')):
    CC |= {f'{a}_{k}': s + v for k, v in {'clavicle': 'Shoulder', 'upperarm': 'Arm', 'forearm': 'ForeArm', 'hand': 'Hand', 'thigh': 'UpLeg', 'calf': 'Leg', 'foot': 'Foot', 'toebase': 'ToeBase'}.items()}
for n in names:
    m = re.match(r'cc_base_(.+?)(_\d+)?$', key(n)); r = m and CC.get(m[1])
    if r and r not in roles: roles[r] = n; used.add(n)
for role in S:                                                      # exact Mixamo names first, then patterns
    hit = None if role in roles else next((n for n in names if key(n) == role.lower()), None)
    if hit: roles[role] = hit; used.add(hit)
for role, p in S.items():
    if role in roles: continue
    ok = (lambda n: re.search(p[0], key(n)) and re.search(p[1], key(n))) if isinstance(p, tuple) else (lambda n: re.search('^' + p if '$' in p else p, key(n)))
    hit = next((n for n in names if n not in used and ok(n)), None)
    if hit: roles[role] = hit; used.add(hit)
need = ['Hips', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot']
miss = [r for r in need if r not in roles]
if miss: sys.exit(f'не распознал кости: {miss}; в файле: {names[:60]}')
Ci = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))
def pack(M):
    M = Ci @ M; q = M.to_quaternion(); return [q.x, q.y, q.z, q.w], list(M.translation)
act = arm.animation_data.action; f0, f1 = (int(round(x)) for x in act.frame_range)
fps = sc.render.fps / sc.render.fps_base
R = {r: {'rest': pack(arm.matrix_world @ arm.data.bones[n].matrix_local), 'q': [], 'p': []} for r, n in roles.items()}
for f in range(f0, f1 + 1):
    sc.frame_set(f)
    for r, n in roles.items():
        q, p = pack(arm.matrix_world @ arm.pose.bones[n].matrix); R[r]['q'].append(q); R[r]['p'].append(p)
json.dump({'fps': fps, 'n': f1 - f0 + 1, 'names': roles, 'roles': R}, open(out, 'w'))
print(f'[blender] {f1 - f0 + 1} кадров, {fps:.0f} fps, костей распознано {len(roles)}')
