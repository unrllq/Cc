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

from .common import MODEL_DIR, SRC_DIR, FPS, STABLE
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


def plan_mouth(av, gap_t, width_t, base_a, M=80):
    """Viterbi: pick a source frame for every output frame."""
    T = len(gap_t)
    f = av.feat; p = av.pose
    sg = (av.stats["gap"][95] - av.stats["gap"][5]) / 6
    sw = (av.stats["width"][95] - av.stats["width"][5]) / 4
    bad = av.covered.copy()
    cand_idx = np.zeros((T, M), int); unary = np.zeros((T, M))
    for t in range(T):
        bp = p[base_a[t]]
        c = ((f[:, 0] - gap_t[t]) / sg) ** 2 + 0.35 * ((f[:, 1] - width_t[t]) / sw) ** 2
        c += ((p[:, 0] - bp[0]) / 4.0) ** 2 + ((p[:, 1] - bp[1]) / 5.0) ** 2 \
            + 0.15 * ((p[:, 2] - bp[2]) / 6.0) ** 2
        c[bad] = np.inf
        idx = np.argpartition(c, M)[:M]
        cand_idx[t] = idx; unary[t] = c[idx]
    # transitions
    acc = unary[0].copy(); back = np.zeros((T, M), int)
    for t in range(1, T):
        prev = cand_idx[t - 1][:, None]; cur = cand_idx[t][None, :]
        cont = av.next[prev] == cur                    # natural playback
        hold = prev == cur
        dgap = np.abs(f[prev, 0] - f[cur, 0]) / sg
        trans = np.where(cont, 0.0, np.where(hold, 0.6, 2.5 + 0.8 * dgap))
        tot = acc[:, None] + trans
        back[t] = np.argmin(tot, 0)
        acc = tot[back[t], np.arange(M)] + unary[t]
    path = np.zeros(T, int); j = int(np.argmin(acc))
    for t in range(T - 1, -1, -1):
        path[t] = cand_idx[t, j]
        j = back[t, j]
    return path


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


class Compositor:
    def __init__(self, av):
        self.av = av
        self.W, self.H = av.size

    def __call__(self, base_img, base_g, src_img, src_g):
        av = self.av
        Lb, Ls = av.lm[base_g], av.lm[src_g]
        if base_g == src_g:
            return base_img
        A = _affine(Ls[STABLE], Lb[STABLE])
        if A is None:
            return base_img
        Ls_w = (np.c_[Ls, np.ones(len(Ls))] @ A.T)
        iod = np.linalg.norm(Lb[33] - Lb[263])
        polys = [_jaw_poly(Lb), _jaw_poly(Ls_w)]
        allp = np.concatenate(polys)
        pad = int(iod * 0.6)
        x0 = max(int(allp[:, 0].min()) - pad, 0); x1 = min(int(allp[:, 0].max()) + pad, self.W)
        y0 = max(int(allp[:, 1].min()) - pad, 0); y1 = min(int(allp[:, 1].max()) + pad, self.H)
        w, h = x1 - x0, y1 - y0
        A2 = A.copy(); A2[:, 2] -= [x0, y0]
        warped = cv2.warpAffine(src_img, A2, (w, h), flags=cv2.INTER_LINEAR,
                                borderMode=cv2.BORDER_REFLECT)
        roi = base_img[y0:y1, x0:x1]
        mask = np.zeros((h, w), np.uint8)
        for poly in polys:
            cv2.fillPoly(mask, [np.round(poly - [x0, y0]).astype(np.int32)], 255)
        # hands in the base frame stay on top
        hp = av.hands[base_g].reshape(-1, 2)
        hp = hp[np.isfinite(hp[:, 0])]
        if len(hp):
            for hand in av.hands[base_g]:
                if np.isfinite(hand[0, 0]):
                    hull = cv2.convexHull((hand - [x0, y0]).astype(np.int32))
                    cv2.fillConvexPoly(mask, hull, 0)
                    cv2.polylines(mask, [hull], True, 0, thickness=max(3, int(iod * 0.12)))
        k = max(3, int(iod * 0.05)) | 1
        mask = cv2.erode(mask, np.ones((k, k), np.uint8))
        sig = iod * 0.09
        m = cv2.GaussianBlur(mask.astype(np.float32) / 255, (0, 0), sig)[..., None]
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


# ----------------------------------------------------------------------------- main
def render(wav, sr, audio_path, out_path, seed=None, style=1.0, vertical=False, crf=18,
           pad_s=(0.25, 0.5), log=print):
    from .audio2mouth import mouth_track
    av = Avatar()
    rng = np.random.default_rng(seed)
    lead, tail = pad_s
    wav_full = np.concatenate([np.zeros(int(lead * sr)), wav, np.zeros(int(tail * sr))])
    n_out = int(np.ceil(len(wav_full) / sr * FPS))
    track = mouth_track(wav_full, sr, n_out)
    base_a, base_b, alpha = base_track(av, n_out, rng)
    gap_t, width_t = mouth_targets(av, track, style)
    src = plan_mouth(av, gap_t, width_t, base_a)
    log(f"  frames: {n_out}, base jumps: {(np.diff(base_a) != 1).sum()}, "
        f"mouth source switches: {(av.next[src[:-1]] != src[1:]).sum()}")
    frames = av.load_frames(set(base_a) | set(base_b) | set(src))
    comp = Compositor(av)

    W, H = av.size
    if vertical:
        cw = int(H * 9 / 16) // 2 * 2
        face_x = av.lm[base_a, 1, 0]
        k = max(3, int(FPS * 1.5) | 1)
        face_x = np.convolve(np.pad(face_x, k // 2, mode="edge"), np.ones(k) / k, "valid")
        ow, oh = 1080, 1920
    else:
        ow, oh = W, H
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{ow}x{oh}",
           "-r", str(FPS), "-i", "-", "-i", str(audio_path),
           "-af", f"adelay={int(lead * 1000)}|{int(lead * 1000)},apad", "-shortest",
           "-c:v", "libx264", "-preset", "medium", "-crf", str(crf), "-pix_fmt", "yuv420p",
           "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(out_path)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for t in range(n_out):
        img = comp(frames[base_a[t]], base_a[t], frames[src[t]], src[t])
        if alpha[t] > 0:
            other = comp(frames[base_b[t]], base_b[t], frames[src[t]], src[t])
            img = cv2.addWeighted(other, alpha[t], img, 1 - alpha[t], 0)
        if vertical:
            x0 = int(np.clip(face_x[t] - cw / 2, 0, W - cw))
            img = cv2.resize(img[:, x0:x0 + cw], (ow, oh), interpolation=cv2.INTER_LANCZOS4)
        proc.stdin.write(img.tobytes())
    proc.stdin.close()
    proc.wait()
    if proc.returncode:
        raise RuntimeError("ffmpeg failed")
    return dict(frames=n_out, duration=n_out / FPS, lead=lead)
