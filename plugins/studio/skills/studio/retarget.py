"""Rotations from any source -> a clip in Adriana's body.json format (local quaternions of 22 bones + hip height)."""
import base64, json
import numpy as np


def qmul(a, b):
    ax, ay, az, aw = np.moveaxis(np.asarray(a, float), -1, 0); bx, by, bz, bw = np.moveaxis(np.asarray(b, float), -1, 0)
    return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)
def qinv(q): return np.asarray(q, float) * [-1, -1, -1, 1]
def norm(v): return v / np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))
def rot(q, v):
    q = np.asarray(q, float); u = q[..., :3]; v = np.broadcast_to(v, u.shape); t = 2 * np.cross(u, v); return v + q[..., 3:] * t + np.cross(u, t)
def between(a, b):
    a, b = np.broadcast_arrays(norm(np.asarray(a, float)), norm(np.asarray(b, float))); return norm(np.concatenate([np.cross(a, b), 1 + (a * b).sum(-1, keepdims=True)], -1) + [0, 0, 0, 1e-9])
def slerp(a, b, t):
    s = np.sign((a * b).sum(-1, keepdims=True)); s[s == 0] = 1; return norm(a * (1 - t) + b * s * t)
def mat2q(M):
    out = np.zeros(M.shape[:-2] + (4,)); F = M.reshape(-1, 3, 3); O = out.reshape(-1, 4)
    for i, m in enumerate(F):
        t = np.trace(m)
        if t > 0: s = np.sqrt(t + 1) * 2; O[i] = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4]
        else:
            k = int(np.argmax(np.diag(m))); a, b = (k + 1) % 3, (k + 2) % 3; s = np.sqrt(max(1e-12, m[k, k] - m[a, a] - m[b, b] + 1)) * 2
            q = np.zeros(4); q[k] = s / 4; q[a] = (m[a, k] + m[k, a]) / s; q[b] = (m[b, k] + m[k, b]) / s; q[3] = (m[b, a] - m[a, b]) / s; O[i] = q
    return norm(out)
def frame(x, y):                                                     # rotation whose X ~ x and Y ~ y
    x = norm(x); z = norm(np.cross(x, y)); return mat2q(np.stack([x, np.cross(z, x), z], -1))
def smooth(a, s):
    r = int(s * 3); k = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum(); p = np.pad(a, [(r, r)] + [(0, 0)] * (a.ndim - 1), 'edge'); return np.stack([np.tensordot(k, p[i:i + 2 * r + 1], 1) for i in range(len(a))])
def smooth_q(q, s):
    q = q.copy()
    for i in range(1, len(q)):
        if (q[i] * q[i - 1]).sum() < 0: q[i] *= -1
    return norm(smooth(q, s))

LIMB = {'Arm': 'ForeArm', 'ForeArm': 'Hand', 'UpLeg': 'Leg', 'Leg': 'Foot', 'Foot': 'ToeBase'}


class Rig:
    def __init__(self, skel, body):
        N = json.load(open(skel))['nodes']; self.N = N; self.body = body
        self.idx = {b['role']: next(i for i, n in enumerate(N) if n['name'] == b['name']) for b in body['bones']}
        self.roles = [b['role'] for b in body['bones']]
        self.W, self.P, self.S = {}, {}, {}
        for i in range(len(N)): self.world(i)
    def world(self, i):
        if i < 0: return np.array([0, 0, 0, 1.]), np.zeros(3), np.ones(3)
        if i not in self.W:
            n = self.N[i]; q, p, s = self.world(n['parent'])
            self.W[i] = norm(qmul(q, n['r'])); self.P[i] = p + rot(q, np.array(n['t']) * s); self.S[i] = s * np.array(n['s'])
        return self.W[i], self.P[i], self.S[i]
    def rest(self, r): return self.W[self.idx[r]]
    def pos(self, r): return self.P[self.idx[r]]

    def clip(self, D, hip_y, fps):
        """D[role] = world rotation from Adriana's rest pose, (n,4); hip_y = hip height as a share of the rest height, (n,)"""
        n = len(hip_y); W = {self.idx[r]: qmul(D[r], self.rest(r)) for r in self.roles if r in D}
        def wq(i):                                                     # bones between roles ride on their parent
            if i < 0: return np.tile([0, 0, 0, 1.], (n, 1))
            if i not in W: W[i] = qmul(wq(self.N[i]['parent']), self.N[i]['r'])
            return W[i]
        Q = np.stack([norm(qmul(qinv(wq(self.N[self.idx[r]]['parent'])), wq(self.idx[r]))) for r in self.roles], 1)
        for i in range(1, n):
            f = (Q[i] * Q[i - 1]).sum(-1) < 0; Q[i][f] *= -1
        h = self.idx['Hips']; pq, pp, ps = self.world(self.N[h]['parent']); p0 = self.P[h].copy(); floor = self.body['floor']
        world = np.tile(p0, (n, 1)); world[:, 1] = floor + (p0[1] - floor) * hip_y
        hips = rot(np.tile(qinv(pq), (n, 1)), world - pp) / ps
        return {'n': n, 'dur': round((n - 1) / fps, 4), 'q': base64.b64encode((np.clip(Q, -1, 1) * 32767).round().astype('<i2').tobytes()).decode(), 'hips': np.round(hips, 3).ravel().tolist(), 'root': [0] * (2 * n)}


def from_skeleton(rig, src):
    R, fps = src['roles'], src['fps']; g = {r: (np.array(v['rest'][0]), np.array(v['rest'][1]), np.array(v['q']), np.array(v['p'])) for r, v in R.items()}
    x = norm(g['LeftUpLeg'][1] - g['RightUpLeg'][1]); yaw = np.arctan2(x[2], x[0]); Y = np.array([0, np.sin(yaw / 2), 0, np.cos(yaw / 2)])      # turn the source to face +Z
    D = {}
    for r in rig.roles:
        if r not in g: continue
        d = qmul(qmul(Y, qmul(g[r][2], qinv(g[r][0]))), qinv(Y))                                   # motion relative to the source rest pose
        base = next((s for s in ('Left', 'Right') if r.startswith(s)), None); part = r[len(base):] if base else r
        k = {'Hand': 'ForeArm', 'ToeBase': 'Foot'}.get(part, part)
        if base and k in LIMB and base + LIMB[k] in g and base + k in g:                           # A-pose rig <- T-pose source
            a = rig.pos(base + LIMB[k]) - rig.pos(base + k); b = rot(Y, g[base + LIMB[k]][1] - g[base + k][1]); d = qmul(d, between(a, b))
        D[r] = norm(d)
    prev = 'Hips'
    for r in ('Spine', 'Spine1', 'Spine2', 'Neck', 'Head'):
        D.setdefault(r, D[prev]); prev = r
    for s in ('Left', 'Right'):
        D.setdefault(s + 'Shoulder', D['Spine2'])
        D.setdefault(s + 'Hand', D[s + 'ForeArm']); D.setdefault(s + 'ToeBase', D[s + 'Foot'])
    feet = min(g[s + 'Foot'][1][1] for s in ('Left', 'Right')); ank = (rig.pos('LeftFoot')[1] - rig.body['floor']) / (rig.pos('Hips')[1] - rig.body['floor'])
    leg = g['Hips'][1][1] - feet; low = feet - leg * ank / (1 - ank)                             # source floor from its own ankles
    hip = (g['Hips'][3][:, 1] - low) / (g['Hips'][1][1] - low)
    return rig.clip(D, hip, fps)


def from_landmarks(rig, src):
    F = src['frames']; ok = [i for i, f in enumerate(F) if f]
    if len(ok) < 10: raise SystemExit('[studio] на видео почти не видно человека целиком')
    A = np.array([F[i] for i in ok])[:, :, :3]; n = len(F)
    L = np.stack([[np.interp(range(n), ok, A[:, j, k]) for k in range(3)] for j in range(33)]).transpose(2, 0, 1); L = smooth(L, 1.6)
    p = lambda i: L[:, i]; m = lambda a, b: (p(a) + p(b)) / 2
    P0 = rig.pos; up0 = np.array([0, 1., 0])
    D = {'Hips': qmul(frame(p(23) - p(24), m(11, 12) - m(23, 24)), qinv(frame(P0('LeftUpLeg') - P0('RightUpLeg'), up0)))}
    chest = qmul(frame(p(11) - p(12), m(11, 12) - m(23, 24)), qinv(frame(P0('LeftArm') - P0('RightArm'), up0)))
    for r, t in (('Spine', .33), ('Spine1', .66), ('Spine2', 1)): D[r] = slerp(D['Hips'], chest, t)
    head = frame(p(7) - p(8), m(2, 5) - m(9, 10)); D['Head'] = smooth_q(head, 2); D['Neck'] = slerp(chest, D['Head'], .5)
    for s, o in (('Left', 0), ('Right', 1)):
        D[s + 'Shoulder'] = chest
        def limb(role, child, parent, d):
            rest = P0(s + child) - P0(s + role); D[s + role] = norm(qmul(between(rot(D[parent], rest), d), D[parent]))
        limb('Arm', 'ForeArm', 'Spine2', p(13 + o) - p(11 + o)); limb('ForeArm', 'Hand', s + 'Arm', p(15 + o) - p(13 + o)); D[s + 'Hand'] = D[s + 'ForeArm']
        limb('UpLeg', 'Leg', 'Hips', p(25 + o) - p(23 + o)); limb('Leg', 'Foot', s + 'UpLeg', p(27 + o) - p(25 + o)); limb('Foot', 'ToeBase', s + 'Leg', p(31 + o) - p(29 + o)); D[s + 'ToeBase'] = D[s + 'Foot']
    for r in D: D[r] = smooth_q(D[r], 1.2)
    # MediaPipe centres the body on the hips: take hip height from Adriana's own legs, so the lower foot stands on the floor
    drop = []
    for s in ('Left', 'Right'):
        y = rot(D['Hips'], P0(s + 'UpLeg') - P0('Hips')) + sum(rot(D[s + a], P0(s + b) - P0(s + a)) for a, b in (('UpLeg', 'Leg'), ('Leg', 'Foot')))
        drop += [P0(s + 'Foot')[1] - y[:, 1], P0(s + 'ToeBase')[1] - (y + rot(D[s + 'Foot'], P0(s + 'ToeBase') - P0(s + 'Foot')))[:, 1]]      # heel or toe, whichever is lower
    fl = rig.body['floor']; hip = (np.max(drop, 0) - fl) / (P0('Hips')[1] - fl)
    return rig.clip(D, smooth(hip, 2), src['fps'])
