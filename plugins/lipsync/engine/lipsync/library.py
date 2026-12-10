"""Step 2: turn raw tracks into the avatar's mouth library.

For every source frame we compute (in a head-normalised coordinate system):
  gap   - inner lip opening        (13 <-> 14)
  width - mouth corner distance    (61 <-> 291)
  outer - outer lip height         (0 <-> 17)
plus head pose (yaw, pitch, roll, scale) and whether a hand covers the lower face.
Landmark trajectories are temporally smoothed so the pasted mouth does not jitter.
"""
import json
import numpy as np
import cv2
from scipy.signal import savgol_filter

from .common import MODEL_DIR, SRC_DIR, STABLE, JAW, UNDER_NOSE


def _smooth(x, win=5, order=2):
    if len(x) < win:
        return x
    return savgol_filter(x, win, order, axis=0)


def head_pose(mat):
    """yaw, pitch, roll in degrees from MediaPipe's 4x4 facial transform."""
    R = mat[:3, :3] / np.linalg.norm(mat[:3, 0])
    yaw = np.degrees(np.arcsin(-np.clip(R[2, 0], -1, 1)))
    pitch = np.degrees(np.arctan2(R[2, 1], R[2, 2]))
    roll = np.degrees(np.arctan2(R[1, 0], R[0, 0]))
    return yaw, pitch, roll


def lower_face_poly(lm):
    """Polygon of the lower face: jaw line + line under the nose."""
    pts = np.concatenate([lm[JAW, :2], lm[UNDER_NOSE[::-1], :2]])
    return pts


def hand_covers_face(hands, lm, margin=0.15):
    """True if any hand landmark falls inside the (slightly grown) lower-face box."""
    poly = lower_face_poly(lm)
    x0, y0 = poly.min(0); x1, y1 = poly.max(0)
    mx, my = (x1 - x0) * margin, (y1 - y0) * margin
    h = hands.reshape(-1, 2)
    h = h[np.isfinite(h[:, 0])]
    if len(h) == 0:
        return False
    inside = (h[:, 0] > x0 - mx) & (h[:, 0] < x1 + mx) & (h[:, 1] > y0 - my) & (h[:, 1] < y1 + my)
    return bool(inside.any())


def build_library(log=print):
    tracks = sorted(MODEL_DIR.glob("*.track.npz"))
    clips, lms, feats, poses, covered, thumbs, owner = [], [], [], [], [], [], []
    for ci, tp in enumerate(tracks):
        d = np.load(tp)
        lm = d["lm"][:, :, :2].astype(np.float64)
        # fill rare missing detections by nearest neighbour in time
        ok = d["ok"]
        if not ok.all():
            idx = np.where(ok)[0]
            for i in np.where(~ok)[0]:
                lm[i] = lm[idx[np.argmin(np.abs(idx - i))]]
        lm = _smooth(lm, 5, 2)
        n = len(lm)
        iod = np.linalg.norm(lm[:, 33] - lm[:, 263], axis=1)          # eye-corner distance = scale
        gap = np.linalg.norm(lm[:, 13] - lm[:, 14], axis=1) / iod
        width = np.linalg.norm(lm[:, 61] - lm[:, 291], axis=1) / iod
        outer = np.linalg.norm(lm[:, 0] - lm[:, 17], axis=1) / iod
        # nose-tip -> chin distance tracks the jaw drop
        jaw = np.linalg.norm(lm[:, 1] - lm[:, 152], axis=1) / iod
        pose = np.array([head_pose(m) for m in d["mat"]])
        pose = np.nan_to_num(pose)
        cov = np.array([hand_covers_face(d["hands"][i], lm[i]) for i in range(n)])
        clips.append(str(d["clip"]))
        lms.append(lm.astype(np.float32))
        feats.append(np.stack([gap, width, outer, jaw], 1))
        poses.append(np.concatenate([pose, iod[:, None]], 1))
        covered.append(cov)
        thumbs.append(d["thumb"])
        owner.append(np.stack([np.full(n, ci), np.arange(n)], 1))
        log(f"  {d['clip']}: hand over face in {cov.sum()} / {n} frames")
    lib = dict(
        lm=np.concatenate(lms), feat=np.concatenate(feats).astype(np.float32),
        pose=np.concatenate(poses).astype(np.float32), covered=np.concatenate(covered),
        thumb=np.concatenate(thumbs), owner=np.concatenate(owner).astype(np.int32),
        size=np.load(tracks[0])["size"],
    )
    f = lib["feat"]
    stats = {k: {q: float(np.percentile(f[:, i], q)) for q in (1, 5, 10, 25, 50, 75, 90, 95, 99)}
             for i, k in enumerate(["gap", "width", "outer", "jaw"])}
    np.savez_compressed(MODEL_DIR / "library.npz", **lib)
    (MODEL_DIR / "library.json").write_text(json.dumps({"clips": clips, "stats": stats}, indent=1))
    log(f"  library: {len(f)} frames; gap p5..p95 = {stats['gap'][5]:.3f}..{stats['gap'][95]:.3f}, "
        f"width p5..p95 = {stats['width'][5]:.3f}..{stats['width'][95]:.3f}")
    return lib
