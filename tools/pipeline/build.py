"""Blender stage: import source -> fix materials -> normalize (meters, base on floor, centered) -> export raw GLB per prop.
usage: python build.py -- jobs.json JOBNAME outdir
"""
import bpy, sys, os, json, glob, re
from mathutils import Vector, Matrix

args = sys.argv[sys.argv.index("--") + 1:]
jobs = json.load(open(args[0]))
job = jobs[args[1]]
OUT = args[2]
os.makedirs(OUT, exist_ok=True)
RAW = "/home/claude/raw"

def log(*a): print("@@", *a, flush=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
src = os.path.join(RAW, job["src"])
ext = os.path.splitext(src)[1].lower()
if ext in (".glb", ".gltf"):
    bpy.ops.import_scene.gltf(filepath=src)
elif ext == ".fbx":
    bpy.ops.import_scene.fbx(filepath=src, use_anim=job.get("anim", False))
elif ext == ".blend":
    bpy.ops.wm.open_mainfile(filepath=src)

# unhide everything (blend files)
for o in bpy.data.objects:
    o.hide_viewport=False; o.hide_render=False
    try: o.hide_set(False)
    except Exception: pass
for c in bpy.data.collections: c.hide_viewport=False; c.hide_render=False
for lc in bpy.context.view_layer.layer_collection.children: lc.exclude=False; lc.hide_viewport=False
# drop junk
for n in job.get("delete", []):
    for o in list(bpy.data.objects):
        if o.name == n or o.name.startswith(n + "."):
            bpy.data.objects.remove(o, do_unlink=True)
for o in list(bpy.data.objects):
    if o.type in ("LIGHT", "CAMERA"):
        bpy.data.objects.remove(o, do_unlink=True)

# ---------- textures ----------
texdirs = [os.path.join(RAW, d) for d in job.get("texdirs", [])]
def find_tex(stem):
    stem_l = stem.lower()
    for d in texdirs:
        for f in glob.glob(os.path.join(d, "**", "*"), recursive=True):
            b = os.path.splitext(os.path.basename(f))[0].lower()
            if b == stem_l:
                return f
    return None

def load_img(path, noncolor=False):
    img = bpy.data.images.load(path, check_existing=True)
    if noncolor:
        img.colorspace_settings.name = "Non-Color"
    return img

# relink broken images
for img in bpy.data.images:
    if img.source != "FILE" or img.packed_file:
        continue
    if img.size[0] == 0:
        stem = os.path.splitext(os.path.basename(bpy.path.abspath(img.filepath) or img.name))[0]
        cands = [stem, re.sub(r"_b$", "", stem)]
        for c in cands:
            f = find_tex(c)
            if f:
                img.filepath = f; img.reload(); log("relinked", img.name, "->", os.path.basename(f)); break
        else:
            log("MISSING", img.name)

def build_pbr(mat, spec):
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs[0], out.inputs[0])
    def tex(key, noncolor):
        f = spec.get(key)
        if not f: return None
        p = f if os.path.isabs(f) else (find_tex(f) or os.path.join(RAW, f))
        n = nt.nodes.new("ShaderNodeTexImage"); n.image = load_img(p, noncolor); return n
    b = tex("base", False)
    if b:
        nt.links.new(b.outputs["Color"], bsdf.inputs["Base Color"])
        if spec.get("alpha"):
            nt.links.new(b.outputs["Alpha"], bsdf.inputs["Alpha"])
    r = tex("rough", True)
    if r: nt.links.new(r.outputs["Color"], bsdf.inputs["Roughness"])
    m = tex("metal", True)
    if m: nt.links.new(m.outputs["Color"], bsdf.inputs["Metallic"])
    else: bsdf.inputs["Metallic"].default_value = spec.get("metallic", 0.0)
    nmap = tex("normal", True)
    if nmap:
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nt.links.new(nmap.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    log("pbr", mat.name, {k: v for k, v in spec.items()})

mats = job.get("materials", {})
for o in bpy.data.objects:
    if o.type != "MESH": continue
    if not o.data.materials and "*" in mats:
        m = bpy.data.materials.new("mat"); o.data.materials.append(m)
for mat in bpy.data.materials:
    spec = mats.get(mat.name) or mats.get("*")
    if spec: build_pbr(mat, spec)

# strip unloadable image nodes (e.g. .dds)
for mat in bpy.data.materials:
    if not mat.use_nodes: continue
    for n in list(mat.node_tree.nodes):
        if n.type == "TEX_IMAGE" and (n.image is None or n.image.size[0] == 0):
            log("drop broken tex node", mat.name, n.image.name if n.image else None)
            mat.node_tree.nodes.remove(n)

# decimate heavy meshes
if job.get("decimate"):
    for o in bpy.data.objects:
        if o.type == "MESH":
            md = o.modifiers.new("dec", "DECIMATE"); md.ratio = job["decimate"]

# ---------- helpers ----------
def subtree(o):
    out = [o]
    for c in o.children: out += subtree(c)
    return out

def world_bbox(objs):
    dg = bpy.context.evaluated_depsgraph_get()
    mn = Vector((1e9,) * 3); mx = Vector((-1e9,) * 3)
    for o in objs:
        if o.type != "MESH": continue
        for c in o.bound_box:
            p = o.matrix_world @ Vector(c)
            mn = Vector(map(min, mn, p)); mx = Vector(map(max, mx, p))
    return mn, mx

def export(objs_top, pid, spec):
    """objs_top: objects to put under a fresh root (keeping world transform)."""
    for o in objs_top:
        if o.name not in bpy.context.view_layer.objects:
            bpy.context.scene.collection.objects.link(o)
    root = bpy.data.objects.new(pid, None)
    bpy.context.scene.collection.objects.link(root)
    for o in objs_top:
        mw = o.matrix_world.copy()
        o.parent = root
        o.matrix_parent_inverse = Matrix.Identity(4)
        o.matrix_world = mw
    bpy.context.view_layer.update()
    allobjs = []
    for o in objs_top: allobjs += subtree(o)
    # pre-rotation (blender Z-up space)
    rot = spec.get("rot")  # degrees xyz
    if rot:
        from mathutils import Euler
        import math
        root.rotation_euler = Euler([math.radians(a) for a in rot])
        bpy.context.view_layer.update()
    mn, mx = world_bbox(allobjs)
    dims = mx - mn
    s = 1.0
    if "scale" in spec: s = spec["scale"]
    elif "h" in spec: s = spec["h"] / dims.z
    elif "max" in spec: s = spec["max"] / max(dims)
    c = Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))
    root.scale = (s, s, s)
    bpy.context.view_layer.update()
    # translate after scale/rot: world = T * R * S ; recompute bbox
    mn2, mx2 = world_bbox(allobjs)
    c2 = Vector(((mn2.x + mx2.x) / 2, (mn2.y + mx2.y) / 2, mn2.z))
    root.location = -c2
    bpy.context.view_layer.update()
    mn3, mx3 = world_bbox(allobjs)
    d = mx3 - mn3
    bpy.ops.object.select_all(action="DESELECT")
    for o in [root] + allobjs:
        try: o.select_set(True)
        except Exception: pass
    path = os.path.join(OUT, pid + ".glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True,
                              export_apply=True, export_yup=True,
                              export_animations=job.get("anim", False),
                              export_image_format="AUTO", export_extras=False)
    # meters: x width, y depth, z height (blender) -> glTF: w=x, h=z, d=y
    log("EXPORT", json.dumps({"id": pid, "w": round(d.x, 3), "h": round(d.z, 3), "d": round(d.y, 3),
                               "verts": sum(len(o.data.vertices) for o in allobjs if o.type == "MESH")}))
    return root, allobjs

items = job.get("items")
if not items:
    tops = [o for o in bpy.data.objects if o.parent is None]
    export(tops, job["id"], job.get("norm", {}))
else:
    for pid, spec in items.items():
        names = spec["match"]
        sel = []
        for o in bpy.data.objects:
            if o.type != "MESH": continue
            if o.name in names or (o.parent and o.parent.name in names):
                sel.append(o)
        if not sel:
            log("NOMATCH", pid); continue
        root, allobjs = export(sel, pid, spec)
        for o in allobjs: bpy.data.objects.remove(o, do_unlink=True)
        bpy.data.objects.remove(root, do_unlink=True)
