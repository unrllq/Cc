#!/usr/bin/env python3
"""
Spiked shell cover — printable STL generator (SDF → marching cubes).
Default params = AirPods Max ear cup (Spike Cover by SEKTOR Ø). Any rounded-box product works:
override params with a JSON file (keys = names in the PARAMS block, cutouts as [[cx,cy,cz],[hx,hy,hz],r]).
Units: mm. Coordinates of the cup: X = front↔back (87 мм), Y = up↔down (104 мм), Z = outward from head (34 мм).
The whole cover is ONE watertight solid (signed distance field → marching cubes):
shell + retaining lip + snap nubs + spikes with filleted bases + cutouts.

Usage:
  python3 sdf_cover.py [--params p.json] [--h 0.4] [--out DIR] [--preview]
    -> DIR/cover_right.stl, cover_left.stl, fit_test.stl  (+ DIR/preview.json for web viewers with --preview)
  params.json extra keys: "SIDES": {"right":["STEM_SLOT","RIGHT_TOP","RIGHT_PORT"],"left":["STEM_SLOT"]}
Measure the real object with calipers first, always print fit_test.stl before the full cover.
Needs: numpy, scikit-image.
"""
import numpy as np, struct, sys
from skimage.measure import marching_cubes

# ---------------- PARAMS ----------------
CUP_W, CUP_H, CUP_D = 87.0, 104.0, 34.0   # ear cup outer size (W × H × depth)
CORNER_P = 4.2      # contour squareness (2 = ellipse, higher = squarer rounded-rect)
EDGE_Q   = 3.0      # how rounded the cup edges are front/back (2 = round, higher = flatter faces)
GAP      = 0.2      # clearance cup → cover (TPU 95A: 0.1–0.3)
WALL     = 2.4      # wall thickness
LIP_Z    = -10.0    # where the lip ends (cup back face is at -CUP_D/2 = -17). Lower = tighter grip
SPIKE_H  = (6.0, 12.0)   # spike height range
SPIKE_R  = (1.6, 2.8)    # spike base radius range (Ø 3.2–5.6)
SPIKE_TIP = 0.5          # tip radius (blunt enough for TPU & skin)
SPIKE_GAP = 6.2          # min distance between spike bases
FILLET   = 1.3           # base fillet (smooth union)
UP_BIAS  = 0.25          # tilt spikes toward +Z (better overhangs when printing opening-down)
NUBS     = 6             # snap nubs on the inner lip
SEED     = 21
# cutouts (center xyz, half-size xyz, corner radius) in cup coords
STEM_SLOT   = ((0, CUP_H/2+3, 2), (8, 12, 14), 3)    # headband stem / pivot — both cups
RIGHT_TOP   = ((0, CUP_H/2+3, 2), (30, 12, 13), 4)   # right: Digital Crown + noise button + stem
RIGHT_PORT  = ((0, -CUP_H/2-3, 0), (11, 12, 7), 3)   # right: charging port on bottom
SIDES = {'right': ['STEM_SLOT', 'RIGHT_TOP', 'RIGHT_PORT'], 'left': ['STEM_SLOT']}
# ----------------------------------------
import json as _json
def _arg(name, default=None):
    return sys.argv[sys.argv.index(name)+1] if name in sys.argv else default
_P = _arg('--params')
if _P:
    _o = _json.load(open(_P))
    for _k, _v in _o.items():
        if isinstance(_v, list) and len(_v) == 3 and isinstance(_v[0], list):  # cutout
            _v = (tuple(_v[0]), tuple(_v[1]), _v[2])
        elif isinstance(_v, list) and len(_v) == 2 and all(isinstance(x, (int, float)) for x in _v):
            _v = tuple(_v)
        globals()[_k] = _v

A, B, D2 = CUP_W/2, CUP_H/2, CUP_D/2

def G(x, y, z):
    u = (np.abs(x/A)**CORNER_P + np.abs(y/B)**CORNER_P)**(1/CORNER_P)
    return (u**EDGE_Q + np.abs(z/D2)**EDGE_Q)**(1/EDGE_Q)

def gradG(p, e=1e-3):
    x, y, z = p
    return np.array([(G(x+e,y,z)-G(x-e,y,z)), (G(x,y+e,z)-G(x,y-e,z)), (G(x,y,z+e)-G(x,y,z-e))])/(2*e)

def cup_point(th, be):
    c, s = np.cos(th), np.sin(th)
    ex = np.sign(c)*np.abs(c)**(2/CORNER_P); ey = np.sign(s)*np.abs(s)**(2/CORNER_P)
    cb, sb = max(0.0, np.cos(be)), np.sin(be)
    k = cb**(2/EDGE_Q)
    return np.array([A*ex*k, B*ey*k, D2*np.sign(sb)*abs(sb)**(2/EDGE_Q)])

def sd_round_box(P, c, hs, r):
    q = np.abs(P - np.array(c, np.float32).reshape(3,1,1,1)) - (np.array(hs, np.float32)-r).reshape(3,1,1,1)
    out = np.sqrt(np.sum(np.maximum(q, 0)**2, axis=0))
    return out + np.minimum(np.max(q, axis=0), 0) - r

def smin(a, b, k):
    h = np.clip(0.5 + 0.5*(b-a)/k, 0, 1)
    return b*(1-h) + a*h - k*h*(1-h)

def sd_round_cone(px, py, pz, a, b, r1, r2):
    # IQ round cone between spheres (a,r1) and (b,r2)
    ba = b - a; l2 = ba @ ba; rr = r1 - r2; a2 = l2 - rr*rr; il2 = 1.0/l2
    pax, pay, paz = px-a[0], py-a[1], pz-a[2]
    y = pax*ba[0]+pay*ba[1]+paz*ba[2]
    z = y - l2
    xx = ((pax*l2-ba[0]*y)**2 + (pay*l2-ba[1]*y)**2 + (paz*l2-ba[2]*y)**2)
    y2 = y*y*l2; z2 = z*z*l2
    k = np.sign(rr)*rr*rr*xx
    res = (np.sqrt(xx*a2*il2) + y*rr)*il2 - r1
    res = np.where(np.sign(z)*a2*z2 > k, np.sqrt(xx + z2)*il2 - r2, res)
    res = np.where(np.sign(y)*a2*y2 < k, np.sqrt(xx + y2)*il2 - r1, res)
    return res

def in_cut(p, cuts, margin):
    for c, hs, r in cuts:
        if np.all(np.abs(p - np.array(c)) < np.array(hs) + margin): return True
    return False

def build(side='right', h=0.4, fit_test=False, log=print):
    cuts = [globals()[n] for n in SIDES.get(side, [])]
    reach = WALL + GAP + SPIKE_H[1] + 3
    xs = np.arange(-A-reach, A+reach+h, h, dtype=np.float32)
    ys = np.arange(-B-reach, B+reach+h, h, dtype=np.float32)
    zs = np.arange(LIP_Z-2, D2+reach+h, h, dtype=np.float32)
    log(f'[{side}] grid {len(xs)}×{len(ys)}×{len(zs)} = {len(xs)*len(ys)*len(zs)/1e6:.1f}M voxels @ {h} mm')
    X, Y, Z = np.meshgrid(xs, ys, zs, indexing='ij')
    g = G(X, Y, Z).astype(np.float32)
    gx, gy, gz = np.gradient(g, h)
    d = (g - 1) / np.maximum(np.sqrt(gx*gx + gy*gy + gz*gz), 1e-6)   # ≈ distance to cup surface
    del gx, gy, gz
    s = np.maximum(GAP - d, d - (GAP + WALL))                         # shell
    rng = np.random.default_rng(SEED)

    if not fit_test:
        # spikes — dart throwing on the outer surface
        pts = []
        for _ in range(12000):
            th, be = rng.uniform(0, 2*np.pi), rng.uniform(-0.9, 1.55)
            pc = cup_point(th, be)
            if pc[2] < LIP_Z + 3: continue
            if in_cut(pc, cuts, 5.0): continue
            if any(np.sum((q - pc)**2) < SPIKE_GAP**2 for q, _ in pts): continue
            n = gradG(pc); n /= np.linalg.norm(n)
            pts.append((pc, n))
        log(f'[{side}] spikes: {len(pts)}')
        for pc, n in pts:
            dvec = n + np.array([0, 0, UP_BIAS]); dvec /= np.linalg.norm(dvec)
            hgt = rng.uniform(*SPIKE_H); r1 = rng.uniform(*SPIKE_R)
            a = pc + n*(GAP + WALL - 0.4)
            b = pc + n*(GAP + WALL) + dvec*hgt
            lo = np.minimum(a, b) - r1 - FILLET - h; hi = np.maximum(a, b) + r1 + FILLET + h
            ix = slice(max(0, int((lo[0]-xs[0])/h)), int((hi[0]-xs[0])/h)+2)
            iy = slice(max(0, int((lo[1]-ys[0])/h)), int((hi[1]-ys[0])/h)+2)
            iz = slice(max(0, int((lo[2]-zs[0])/h)), int((hi[2]-zs[0])/h)+2)
            sub = s[ix, iy, iz]
            sp = sd_round_cone(X[ix,iy,iz], Y[ix,iy,iz], Z[ix,iy,iz], a, b, r1, SPIKE_TIP)
            s[ix, iy, iz] = smin(sub, sp.astype(np.float32), FILLET)

    s = np.maximum(s, GAP - d)   # keep the cup cavity clean (no spike bases poking in)

    # snap nubs on inner lip
    for i in range(NUBS):
        th = (i + 0.5) / NUBS * 2*np.pi
        for be in np.linspace(-1.2, 0, 400):
            pc = cup_point(th, be)
            if pc[2] >= LIP_Z + 3.5: break
        n = gradG(pc); n /= np.linalg.norm(n)
        c = pc + n*(GAP + 0.7)
        sph = np.sqrt((X-c[0])**2 + (Y-c[1])**2 + (Z-c[2])**2) - 1.6
        s = smin(s, sph, 0.6)

    # cutouts, flat lip plane, optional fit-test band
    P = np.stack([X, Y, Z])
    for c, hs, r in cuts:
        s = np.maximum(s, -sd_round_box(P, c, hs, r))
    del P
    s = np.maximum(s, LIP_Z - Z)
    if fit_test: s = np.maximum(s, Z - (LIP_Z + 14))
    s[0,:,:] = s[-1,:,:] = s[:,0,:] = s[:,-1,:] = s[:,:,0] = s[:,:,-1] = 1
    del X, Y, Z, g, d
    v, f, _, _ = marching_cubes(s, 0.0, spacing=(h, h, h))
    v += np.array([xs[0], ys[0], zs[0]])
    # orient outward
    tri = v[f]; vol = np.einsum('ij,ij->i', tri[:,0], np.cross(tri[:,1], tri[:,2])).sum()/6
    if vol < 0: f = f[:, ::-1]
    # watertight check
    e = np.sort(np.concatenate([f[:,[0,1]], f[:,[1,2]], f[:,[2,0]]]), axis=1)
    _, cnt = np.unique(e, axis=0, return_counts=True)
    log(f'[{side}] {len(f)} tris, volume {abs(vol)/1000:.1f} cm³, non-manifold edges: {(cnt != 2).sum()}')
    return v.astype(np.float32), f.astype(np.int64), abs(vol)

def to_print_pose(v):
    # opening down on the bed: lip plane → Z = 0
    out = v.copy(); out[:, 2] -= LIP_Z
    return out

def write_stl(path, v, f):
    tri = v[f]; n = np.cross(tri[:,1]-tri[:,0], tri[:,2]-tri[:,0])
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    data = np.zeros(len(f), dtype=[('n','<f4',3),('v','<f4',(3,3)),('a','<u2')])
    data['n'] = n; data['v'] = tri
    with open(path, 'wb') as fh:
        fh.write(b'AirPods Max spike cover'.ljust(80, b' ')); fh.write(struct.pack('<I', len(f))); fh.write(data.tobytes())

def write_preview(path, h=0.9):
    """Low-res meshes for browser viewers: {side:{b: base64(gzip(int16 xyz*200 + uint32 idx)), nv, nf}}"""
    import base64, gzip
    out = {}
    jobs = [(sd, sd, False) for sd in SIDES] + [('fit', next(iter(SIDES)), True)]
    for key, side, ft in jobs:
        v, f, _ = build(side, h, fit_test=ft, log=lambda *a: None)
        v = to_print_pose(v)
        raw = np.round(v*200).astype(np.int16).tobytes() + f.astype(np.uint32).tobytes()
        out[key] = {'b': base64.b64encode(gzip.compress(raw, 9)).decode(), 'nv': len(v), 'nf': len(f)}
    _json.dump(out, open(path, 'w'))

if __name__ == '__main__':
    import os
    h = float(_arg('--h', 0.4)); od = _arg('--out', '.'); os.makedirs(od, exist_ok=True)
    for side in SIDES:
        v, f, vol = build(side, h)
        write_stl(os.path.join(od, f'cover_{side}.stl'), to_print_pose(v), f)
    v, f, _ = build(next(iter(SIDES)), h, fit_test=True)
    write_stl(os.path.join(od, 'fit_test.stl'), to_print_pose(v), f)
    if '--preview' in sys.argv:
        write_preview(os.path.join(od, 'preview.json'))
        print('preview.json written')
