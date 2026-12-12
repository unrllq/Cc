"""Step 3: audio -> lip-synced video of the avatar.

1. base track   : endless natural footage of her (video-texture walk through the clips,
                  jumping only between near-identical frames, with short cross-fades)
2. mouth plan   : for every output frame choose which real frame of her to take the lower
                  face from (Viterbi over the mouth library: match target mouth shape,
                  match head pose of the base frame, prefer continuous real motion)
3. composite    : warp the chosen lower face onto the base frame using rigid face points,
                  blend with a feathered jaw mask, transfer low-frequency colour, keep hands
"""
import json
import subprocess
import numpy as np
import cv2

from .common import MODEL_DIR, SRC_DIR, FPS, STABLE, JAW, UNDER_NOSE, LIP_OUTER, LIP_INNER
from scipy.interpolate import RBFInterpolator
from .library import lower_face_poly


# ----------------------------------------------------------------------------- loading
class Avatar:
    def __init__(self):
        lib = np.load(MODEL_DIR / "library.npz")
        self.lm = lib["lm"]; self.feat = lib["feat"]; self.pose = lib["pose"]
        self.covered = lib["covered"]; self.thumb = lib["thumb"].astype(np.float32)
        self.owner = lib["owner"]; self.size = tuple(int(v) for v in lib["size"])
        meta = json.loads((MODEL_DIR / "library.json").read_text())
        self.clips = meta["clips"]
        self.stats = {k: {int(q): v for q, v in d.items()} for k, d in meta["stats"].items()}
        self.n = len(self.feat)
        self.hands = np.concatenate([np.load(MODEL_DIR / f"{c[:-4]}.track.npz")["hands"]
                                     for c in self.clips])
        # global index of the next frame in the same clip (-1 at clip end)
        nxt = np.arange(1, self.n + 1)
        ends = np.r_[np.where(np.diff(self.owner[:, 0]) != 0)[0], self.n - 1]
        nxt[ends] = -1
        self.next = nxt

    def load_frames(self, wanted):
        """Decode only the frames whose global index is in `wanted`."""
        wanted = set(int(w) for w in wanted)
        out = {}
        g = 0
        for c in self.clips:
            cap = cv2.VideoCapture(str(SRC_DIR / c))
            while True:
                ok, fr = cap.read()
                if not ok:
                    break
                if g in wanted:
                    out[g] = fr
                g += 1
            cap.release()
        return out


# ----------------------------------------------------------------------------- base track
def base_track(av, n_out, rng, min_run=36, xfade=4):
    """Return per output frame (a, b, alpha): show frame a blended with b by alpha."""
    th = av.thumb.reshape(av.n, -1)
    th = (th - th.mean(1, keepdims=True)) / (th.std(1, keepdims=True) + 1e-6)
    sq = (th ** 2).sum(1)
    D = np.sqrt(np.maximum(sq[:, None] + sq[None, :] - 2 * th @ th.T, 0) / th.shape[1])
    # a jump i -> j is allowed if frame i looks like frame j-1 (so the cut is invisible)
    cur = int(rng.integers(0, 24))  # all clips start from the same frame; start near it
    seq, run = [], 0
    while len(seq) < n_out + xfade:
        seq.append(cur); run += 1
        nxt = av.next[cur]
        want_jump = nxt < 0 or av.next[nxt] < 0 or (run > min_run and rng.random() < 0.04)
        if want_jump:
            cand = D[cur].copy()
            same = av.owner[:, 0] == av.owner[cur, 0]
            cand[same & (np.abs(np.arange(av.n) - cur) < 48)] = np.inf
            cand[av.next < 0] = np.inf
            # avoid landing where the remaining run is very short
            ok = np.isfinite(cand)
            if ok.any():
                best = np.argsort(cand)[:6]
                best = best[np.isfinite(cand[best])]
                tgt = int(rng.choice(best[: max(1, len(best) // 2 + 1)]))
                if cand[tgt] < 0.55 or nxt < 0:
                    nxt = av.next[tgt] if av.next[tgt] >= 0 else tgt
                    run = 0
        if nxt < 0:
            nxt = cur  # should not happen; hold
        cur = int(nxt)
    # cross-fade at every discontinuity
    # after a jump, fade out the old path (continued for a few frames) over the new one
    a = np.array(seq[:n_out]); b = a.copy(); alpha = np.zeros(n_out)
    for t in range(1, n_out):
        if av.next[seq[t - 1]] != seq[t]:
            for k in range(xfade):
                tt = t + k
                if tt >= n_out:
                    break
                prev_old = seq[t - 1]
                for _ in range(k + 1):
                    prev_old = av.next[prev_old] if av.next[prev_old] >= 0 else prev_old
                b[tt] = prev_old
                alpha[tt] = 1 - (k + 1) / (xfade + 1)
    return a, b, alpha


# ----------------------------------------------------------------------------- mouth plan
def mouth_targets(av, track, style=1.0):
    st = av.stats
    o = np.clip(track["open"], 0, 1)
    voiced = o[track["active"] > 0.3]
    if len(voiced) > 10:                       # use her full range: loud vowels -> wide open
        o = np.clip(o / max(np.percentile(voiced, 92), 0.2), 0, 1)
    gap_q = np.array([st["gap"][q] for q in (1, 5, 10, 25, 50, 75, 90, 95, 99)])
    qs = np.array([1, 5, 10, 25, 50, 75, 90, 95, 99], float)
    # open 0 -> 1st percentile (closed), open 1 -> 97th percentile (wide)
    gap_t = np.interp(2 + 95 * o ** (1 / style), qs, gap_q)
    w_mid = st["width"][50]; w_amp = (st["width"][90] - st["width"][10]) / 2
    width_t = w_mid + 0.8 * w_amp * track["spread"]
    return gap_t, width_t


def plan_mouth(av, gap_t, width_t, base_a, M=90, switch_cost=6.0, cut_frames=()):
    """Viterbi: pick a source frame for every output frame.

    Prefers long runs of her real motion. Inside a run the footage may be time-warped
    (hold = 0.5x, skip one = 2x) so a run can follow the target longer instead of
    jumping. A jump costs `switch_cost` plus a penalty for mouth-shape and mouth-velocity
    mismatch, so the jumps that remain land on a compatible frame (and get morphed).
    """
    T = len(gap_t)
    f = av.feat; p = av.pose
    sg = (av.stats["gap"][95] - av.stats["gap"][5]) / 6
    sw = (av.stats["width"][95] - av.stats["width"][5]) / 4
    nxt = av.next
    nxt2 = np.where(nxt >= 0, nxt[np.maximum(nxt, 0)], -1)
    # velocity of her real mouth at each source frame, and of the target
    vel_src = np.zeros(av.n)
    ok = nxt >= 0
    vel_src[ok] = f[nxt[ok], 0] - f[ok, 0]
    vel_t = np.gradient(gap_t)
    bad = av.covered.copy()
    cand_idx = np.zeros((T, M), int); unary = np.zeros((T, M))
    for t in range(T):
        bp = p[base_a[t]]
        c = ((f[:, 0] - gap_t[t]) / sg) ** 2 + 0.35 * ((f[:, 1] - width_t[t]) / sw) ** 2
        c += 0.5 * ((vel_src - vel_t[t]) / sg) ** 2
        c += ((p[:, 0] - bp[0]) / 3.0) ** 2 + ((p[:, 1] - bp[1]) / 4.0) ** 2 \
            + 0.15 * ((p[:, 2] - bp[2]) / 6.0) ** 2
        c[bad] = np.inf
        idx = np.argpartition(c, M)[:M]
        cand_idx[t] = idx; unary[t] = c[idx]
    cut_frames = set(cut_frames)
    acc = unary[0].copy(); back = np.zeros((T, M), int)
    for t in range(1, T):
        prev = cand_idx[t - 1][:, None]; cur = cand_idx[t][None, :]
        if t in cut_frames:                             # camera cut: a mouth jump is free
            tot = acc[:, None] + np.zeros((M, M))
            back[t] = np.argmin(tot, 0)
            acc = tot[back[t], np.arange(M)] + unary[t]
            continue
        cont = nxt[prev] == cur                         # 1x real playback
        skip = nxt2[prev] == cur                        # 2x
        hold = prev == cur                              # 0.5x (freeze one frame)
        dgap = np.abs(f[nxt[prev] * (nxt[prev] >= 0) + prev * (nxt[prev] < 0), 0] - f[cur, 0]) / sg
        dvel = np.abs(vel_src[prev] - vel_src[cur]) / sg
        trans = np.where(cont, 0.0, np.where(skip, 0.8, np.where(hold, 0.9,
                         switch_cost + 2.0 * dgap ** 2 + 1.0 * dvel)))
        tot = acc[:, None] + trans
        back[t] = np.argmin(tot, 0)
        acc = tot[back[t], np.arange(M)] + unary[t]
    path = np.zeros(T, int); j = int(np.argmin(acc))
    for t in range(T - 1, -1, -1):
        path[t] = cand_idx[t, j]
        j = back[t, j]
    return path


def is_jump(av, a, b):
    """True if going from source frame a to b is a real jump (not 1x / 2x / hold)."""
    n1 = av.next[a]
    n2 = av.next[n1] if n1 >= 0 else -1
    return not (b == a or b == n1 or b == n2)


# ----------------------------------------------------------------------------- composite
def _affine(src_pts, dst_pts):
    A, _ = cv2.estimateAffinePartial2D(src_pts.astype(np.float32), dst_pts.astype(np.float32),
                                       method=cv2.LMEDS)
    return A


def _jaw_poly(lm, shrink=0.93):
    poly = lower_face_poly(lm).copy()
    cx = poly[:, 0].mean()
    poly[:, 0] = cx + (poly[:, 0] - cx) * shrink
    return poly


_DIS = None


def _flow(a, b):
    global _DIS
    if _DIS is None:
        _DIS = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    ga = cv2.cvtColor(a, cv2.COLOR_BGR2GRAY); gb = cv2.cvtColor(b, cv2.COLOR_BGR2GRAY)
    return _DIS.calc(ga, gb, None)


def morph(a, b, t):
    """Optical-flow morph between two aligned patches (t=0 -> a, t=1 -> b)."""
    F = _flow(a, b)          # a(x) ~ b(x + F)
    G = _flow(b, a)          # b(x) ~ a(x + G)
    h, w = a.shape[:2]
    gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    wa = cv2.remap(a, gx + t * G[..., 0],
                   gy + t * G[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    wb = cv2.remap(b, gx + (1 - t) * F[..., 0], gy + (1 - t) * F[..., 1], cv2.INTER_LINEAR,
                   borderMode=cv2.BORDER_REFLECT)
    return cv2.addWeighted(wa, 1 - t, wb, t, 0)


# rigid inner-face points (no silhouette points: those slide when the head turns)
RIGID = [6, 168, 197, 195, 5, 4, 1, 33, 133, 362, 263, 130, 359, 98, 327, 50, 280]
LIPS = sorted(set(LIP_OUTER + LIP_INNER))
NOSE_LINE = [u for u in UNDER_NOSE if u not in (234, 454, 227, 447)]


class FaceWarp:
    """Dense warp of a source frame's lower face onto the base frame's geometry.

    The jaw outline is forced onto the *base* jaw outline (only the chin moves down/up by the
    difference in mouth opening), so the silhouette of the face never doubles or widens.
    Lips keep the source shape, anchored at the base upper lip. Thin-plate spline between.
    """

    def __init__(self, av):
        self.av = av

    def targets(self, base_g, src_g):
        av = self.av
        Lb, Ls = av.lm[base_g].astype(np.float64), av.lm[src_g].astype(np.float64)
        A = _affine(Ls[RIGID], Lb[RIGID])
        if A is None:
            return None
        Lw = np.c_[Ls, np.ones(len(Ls))] @ A.T              # source aligned to base (similarity)
        iod = np.linalg.norm(Lb[33] - Lb[263])
        down = Lb[152] - Lb[1]; down /= np.linalg.norm(down) + 1e-9
        drop = (Lw[152] - Lw[1]) @ down - (Lb[152] - Lb[1]) @ down   # extra jaw opening
        drop = float(np.clip(drop, -0.45 * iod, 0.45 * iod))
        # how much each jaw point follows the chin (1 at the chin, 0 up at the ears)
        dj = (Lb[JAW] - Lb[1]) @ down
        wj = np.clip(dj / max(dj.max(), 1e-6), 0, 1) ** 2
        jaw_q = Lb[JAW] + (wj * drop)[:, None] * down
        lip_shift = Lb[0] - Lw[0]
        lip_q = Lw[LIPS] + lip_shift
        # lower lip / mouth also follow the chin slightly so lips and jaw stay consistent
        ctr = Lb[JAW].mean(0)
        out_n = Lb[JAW] - ctr; out_n /= np.linalg.norm(out_n, axis=1, keepdims=True) + 1e-9
        neck_q = jaw_q + out_n * 0.35 * iod
        Ainv = cv2.invertAffineTransform(A)
        lin = Ainv[:, :2]
        neck_s = Ls[JAW] + (out_n * 0.35 * iod) @ lin.T
        q = np.concatenate([Lb[RIGID], Lb[NOSE_LINE], jaw_q, lip_q, neck_q])
        sp = np.concatenate([Ls[RIGID], Ls[NOSE_LINE], Ls[JAW], Ls[LIPS], neck_s])
        return dict(q=q, src=sp, Ainv=Ainv, jaw_q=jaw_q, iod=iod, drop=drop)

    def warp(self, src_img, T, box):
        """Remap src_img into the base ROI `box` so that control points land on targets."""
        x0, y0, x1, y1 = box
        w, h = x1 - x0, y1 - y0
        # anchor the ROI border to the plain similarity transform
        bx = np.linspace(x0, x1, 7); by = np.linspace(y0, y1, 7)
        border = np.array([[x, y] for x in bx for y in (y0, y1)] + [[x, y] for y in by[1:-1] for x in (x0, x1)])
        border_s = np.c_[border, np.ones(len(border))] @ T["Ainv"].T
        q = np.concatenate([T["q"], border]); sp = np.concatenate([T["src"], border_s])
        # fit the residual from the similarity map (smooth, well-conditioned)
        base_map = np.c_[q, np.ones(len(q))] @ T["Ainv"].T
        rbf = RBFInterpolator(q, sp - base_map, kernel="thin_plate_spline", smoothing=1.0)
        step = 6
        gx, gy = np.meshgrid(np.arange(x0, x1 + step, step, dtype=np.float64),
                             np.arange(y0, y1 + step, step, dtype=np.float64))
        g = np.c_[gx.ravel(), gy.ravel()]
        m = (np.c_[g, np.ones(len(g))] @ T["Ainv"].T + rbf(g)).astype(np.float32)
        cx = m[:, 0].reshape(gx.shape); cy = m[:, 1].reshape(gx.shape)
        # bilinear upsampling of the coarse map: pixel (x, y) sits at grid coord (x/step, y/step)
        X, Y = np.meshgrid(np.arange(w, dtype=np.float32) / step, np.arange(h, dtype=np.float32) / step)
        mx = cv2.remap(cx, X, Y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        my = cv2.remap(cy, X, Y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        return cv2.remap(src_img, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)


class Compositor:
    def __init__(self, av):
        self.av = av
        self.W, self.H = av.size
        self.fw = FaceWarp(av)

    def __call__(self, base_img, base_g, src_img, src_g, src2=None, t=0.0):
        """Paste the lower face of src onto base; optionally morph src -> src2 by t."""
        av = self.av
        Lb = av.lm[base_g]
        if base_g == src_g and src2 is None:
            return base_img
        T1 = self.fw.targets(base_g, src_g)
        if T1 is None:
            return base_img
        T2 = self.fw.targets(base_g, src2[1]) if src2 is not None else None
        if T2 is None:
            src2 = None

        def target_poly(T):
            poly = np.concatenate([T["jaw_q"], Lb[UNDER_NOSE[::-1], :2]])
            cx = poly[:, 0].mean(); poly[:, 0] = cx + (poly[:, 0] - cx) * 0.93
            return poly
        polys = [_jaw_poly(Lb), target_poly(T1)] + ([target_poly(T2)] if T2 else [])
        iod = T1["iod"]
        allp = np.concatenate(polys)
        pad = int(iod * 0.6)
        x0 = max(int(allp[:, 0].min()) - pad, 0); x1 = min(int(allp[:, 0].max()) + pad, self.W)
        y0 = max(int(allp[:, 1].min()) - pad, 0); y1 = min(int(allp[:, 1].max()) + pad, self.H)
        w, h = x1 - x0, y1 - y0
        box = (x0, y0, x1, y1)
        warped = self.fw.warp(src_img, T1, box)
        if src2 is not None:
            warped = morph(warped, self.fw.warp(src2[0], T2, box), t)
        roi = base_img[y0:y1, x0:x1]
        mask = np.zeros((h, w), np.uint8)
        for poly in polys:
            cv2.fillPoly(mask, [np.round(poly - [x0, y0]).astype(np.int32)], 255)
        # hands in the base frame stay on top
        for hand in av.hands[base_g]:
            if np.isfinite(hand[0, 0]):
                hull = cv2.convexHull((hand - [x0, y0]).astype(np.int32))
                cv2.fillConvexPoly(mask, hull, 0)
                cv2.polylines(mask, [hull], True, 0, thickness=max(3, int(iod * 0.12)))
        k = max(3, int(iod * 0.05)) | 1
        mask = cv2.erode(mask, np.ones((k, k), np.uint8))
        m = cv2.GaussianBlur(mask.astype(np.float32) / 255, (0, 0), iod * 0.09)[..., None]
        # low-frequency colour transfer (lighting / exposure differences)
        rf, wf = roi.astype(np.float32), warped.astype(np.float32)
        big = iod * 0.35
        hard = (mask > 0).astype(np.float32)[..., None]
        norm = cv2.GaussianBlur(hard, (0, 0), big)[..., None] + 1e-4
        mb = cv2.GaussianBlur(rf * hard, (0, 0), big) / norm
        ms = cv2.GaussianBlur(wf * hard, (0, 0), big) / norm
        wf = np.clip(wf + (mb - ms), 0, 255)
        out = base_img.copy()
        out[y0:y1, x0:x1] = np.clip(rf * (1 - m) + wf * m, 0, 255).astype(np.uint8)
        return out


def mouth_schedule(av, src, cuts=()):
    """Per output frame: (src_a, src_b, t). Jumps get a 2-frame optical-flow morph
    centred on the jump; jumps on a camera cut stay hard (the cut hides them)."""
    T = len(src)
    sched = [(int(g), None, 0.0) for g in src]
    cuts = set(cuts)
    prev_frame = np.arange(av.n) - 1
    first = np.r_[0, np.where(np.diff(av.owner[:, 0]) != 0)[0] + 1]
    prev_frame[first] = first                      # clip start: no previous frame
    last = -10
    for t in range(1, T):
        if t in cuts or not is_jump(av, src[t - 1], src[t]) or t - last < 3:
            continue
        last = t
        # frame t-1: still mostly old, already 1/3 towards the new shape
        b_prev = int(prev_frame[src[t]])
        sched[t - 1] = (int(src[t - 1]), b_prev, 1 / 3)
        # frame t: old chain continued, 2/3 new
        a_next = int(av.next[src[t - 1]]) if av.next[src[t - 1]] >= 0 else int(src[t - 1])
        sched[t] = (a_next, int(src[t]), 2 / 3)
    return sched


# ----------------------------------------------------------------------------- camera / edit
SHOT_ZOOMS = {"h": [1.0, 1.32, 1.68], "v": [1.0, 1.22, 1.42]}


def plan_shots(active, rng, min_len=36, max_len=96):
    """Cut points (output frame indices) placed in speech pauses, else at quiet moments."""
    T = len(active)
    quiet = active < 0.12
    cand = []
    i = 0
    while i < T:
        if quiet[i]:
            j = i
            while j < T and quiet[j]:
                j += 1
            if j - i >= 3:
                cand.append((i + j) // 2)
            i = j
        else:
            i += 1
    cuts, last = [], 0
    cand = [c for c in cand if c > 0]
    while True:
        ok = [c for c in cand if min_len <= c - last <= max_len and T - c >= min_len // 2]
        if ok:
            c = ok[0] if (ok[0] - last) >= 48 or len(ok) == 1 else ok[min(1, len(ok) - 1)]
        elif T - last > max_len + min_len // 2:
            lo, hi = last + min_len, min(last + max_len, T - min_len // 2)
            c = lo + int(np.argmin(active[lo:hi]))       # quietest moment inside speech
        else:
            break
        cuts.append(int(c)); last = c
    return cuts


def base_shots(av, n_out, cuts, rng):
    """Natural footage for every shot; each shot starts somewhere else in the clips."""
    th = av.thumb.reshape(av.n, -1)
    th = (th - th.mean(1, keepdims=True)) / (th.std(1, keepdims=True) + 1e-6)
    remain = np.zeros(av.n, int)
    for g in range(av.n - 1, -1, -1):
        remain[g] = 0 if av.next[g] < 0 else remain[av.next[g]] + 1
    bounds = [0] + list(cuts) + [n_out]
    seq, used = [], []
    cur = int(rng.integers(0, 24))
    for si in range(len(bounds) - 1):
        L = bounds[si + 1] - bounds[si]
        if si > 0:
            ok = remain >= L
            for u in used:                               # avoid re-using the same footage
                ok &= ~((av.owner[:, 0] == av.owner[u, 0]) & (np.abs(np.arange(av.n) - u) < 60))
            if not ok.any():
                ok = remain >= L
            cand = np.where(ok)[0]
            # prefer a similar body position so the cut reads as a punch-in, not a teleport
            d = np.sqrt(((th[cand] - th[cur]) ** 2).mean(1))
            top = cand[np.argsort(d)[:max(8, len(cand) // 12)]]
            cur = int(rng.choice(top))
        used.append(cur)
        g = cur
        for _ in range(L):
            seq.append(g)
            g = av.next[g] if av.next[g] >= 0 else g
        cur = seq[-1]
    return np.array(seq[:n_out])


def camera_path(av, base, cuts, vertical, rng):
    """Per frame crop box (x, y, w, h) in source pixels: a shot size per shot,
    alternating wide / medium / close, with a slow push-in and soft face follow."""
    W, H = av.size
    zooms = SHOT_ZOOMS["v" if vertical else "h"]
    aspect = 9 / 16 if vertical else W / H
    bounds = [0] + list(cuts) + [len(base)]
    boxes = np.zeros((len(base), 4))
    level = 0 if not vertical else 1
    order = [0, 1, 2, 1, 0, 2] if len(zooms) == 3 else [0, 1]
    for si in range(len(bounds) - 1):
        a, b = bounds[si], bounds[si + 1]
        if si > 0:
            choices = [z for z in range(len(zooms)) if z != level]
            level = int(rng.choice(choices))
        z0 = zooms[level]
        lm = av.lm[base[a:b]]
        fx = lm[:, 1, 0]                                  # nose tip
        fy = (lm[:, 33, 1] + lm[:, 263, 1]) / 2           # eye line
        k = min(len(fx), 25) | 1
        if len(fx) >= 3:
            fx = np.convolve(np.pad(fx, k // 2, mode="edge"), np.ones(k) / k, "valid")
            fy = np.convolve(np.pad(fy, k // 2, mode="edge"), np.ones(k) / k, "valid")
        n = b - a
        push = 1 + 0.045 * (0.5 - 0.5 * np.cos(np.pi * np.arange(n) / max(n - 1, 1)))
        for i in range(n):
            z = z0 * push[i]
            ch = H / z
            cw = ch * aspect
            if cw > W:
                cw = W; ch = cw / aspect
            cx = fx[i]
            # eyes at ~38% of the frame height in tighter shots, natural framing when wide
            eye_pos = 0.38 if z > 1.15 else 0.5
            cy = fy[i] + (0.5 - eye_pos) * ch if z > 1.15 else H / 2
            x = np.clip(cx - cw / 2, 0, W - cw); y = np.clip(cy - ch / 2, 0, H - ch)
            boxes[a + i] = (x, y, cw, ch)
    return boxes


def apply_camera(img, box, ow, oh):
    x, y, w, h = box
    # sub-pixel crop via affine, then gentle sharpening when we enlarge a lot
    sx, sy = ow / w, oh / h
    M = np.array([[sx, 0, -x * sx], [0, sy, -y * sy]], np.float32)
    out = cv2.warpAffine(img, M, (ow, oh), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
    if sx > 1.25:
        blur = cv2.GaussianBlur(out, (0, 0), 1.2)
        out = cv2.addWeighted(out, 1.35, blur, -0.35, 0)
    return out


# ----------------------------------------------------------------------------- main
def plan(av, wav, sr, seed=None, style=1.0, vertical=False, cuts=True, pad_s=(0.25, 0.5)):
    """Everything except pixels: shots, base footage, camera, mouth schedule."""
    from .audio2mouth import mouth_track
    rng = np.random.default_rng(seed)
    lead, tail = pad_s
    wav_full = np.concatenate([np.zeros(int(lead * sr)), wav, np.zeros(int(tail * sr))])
    n_out = int(np.ceil(len(wav_full) / sr * FPS))
    track = mouth_track(wav_full, sr, n_out)
    if cuts:
        cut_pts = plan_shots(track["active"], rng)
        base_a = base_shots(av, n_out, cut_pts, rng)
        base_b, alpha = base_a.copy(), np.zeros(n_out)
        boxes = camera_path(av, base_a, cut_pts, vertical, rng)
    else:
        cut_pts = []
        base_a, base_b, alpha = base_track(av, n_out, rng)
        boxes = camera_path(av, base_a, [], vertical, rng)
    gap_t, width_t = mouth_targets(av, track, style)
    src = plan_mouth(av, gap_t, width_t, base_a, cut_frames=cut_pts)
    sched = mouth_schedule(av, src, cut_pts)
    return dict(n_out=n_out, lead=lead, cuts=cut_pts, base_a=base_a, base_b=base_b, alpha=alpha,
                boxes=boxes, src=src, sched=sched)


def render(wav, sr, audio_path, out_path, seed=None, style=1.0, vertical=False, crf=18,
           cuts=True, pad_s=(0.25, 0.5), log=print):
    av = Avatar()
    P = plan(av, wav, sr, seed, style, vertical, cuts, pad_s)
    n_out, lead, cut_pts = P["n_out"], P["lead"], P["cuts"]
    base_a, base_b, alpha, boxes, src, sched = (P[k] for k in ("base_a", "base_b", "alpha", "boxes", "src", "sched"))
    W, H = av.size
    ow, oh = (1080, 1920) if vertical else (W, H)
    n_jumps = sum(is_jump(av, x, y) for x, y in zip(src[:-1], src[1:]))
    log(f"  frames: {n_out}, shots: {len(cut_pts) + 1}, mouth jumps: {n_jumps} "
        f"({n_jumps / n_out * FPS:.1f}/s, morphed)")
    need = set(base_a) | set(base_b) | {s[0] for s in sched} | {s[1] for s in sched if s[1] is not None}
    frames = av.load_frames(need)
    comp = Compositor(av)

    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{ow}x{oh}",
           "-r", str(FPS), "-i", "-", "-i", str(audio_path),
           "-af", f"adelay={int(lead * 1000)}|{int(lead * 1000)},apad", "-shortest",
           "-c:v", "libx264", "-preset", "medium", "-crf", str(crf), "-pix_fmt", "yuv420p",
           "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(out_path)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for t in range(n_out):
        sa, sb, mt = sched[t]
        s2 = (frames[sb], sb) if sb is not None else None
        img = comp(frames[base_a[t]], base_a[t], frames[sa], sa, s2, mt)
        if alpha[t] > 0:
            other = comp(frames[base_b[t]], base_b[t], frames[sa], sa, s2, mt)
            img = cv2.addWeighted(other, alpha[t], img, 1 - alpha[t], 0)
        proc.stdin.write(apply_camera(img, boxes[t], ow, oh).tobytes())
    proc.stdin.close()
    proc.wait()
    if proc.returncode:
        raise RuntimeError("ffmpeg failed")
    return dict(frames=n_out, duration=n_out / FPS, lead=lead, cuts=cut_pts)
