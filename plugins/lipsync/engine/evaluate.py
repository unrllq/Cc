#!/usr/bin/env python3
"""Measure lip-sync quality of rendered videos against her real footage.

    python3 evaluate.py out.mp4 [more.mp4 ...]

For each video the mouth is re-tracked with MediaPipe and compared with the source clips:
  sync     correlation of lip opening with the speech loudness (best lag, in frames;
           positive lag = lips move before the sound, which is natural)
  acc/vel  jerkiness of the mouth (her real footage: ~0.85)
  HF>4Hz   share of mouth motion faster than 4 Hz, i.e. flutter (real: ~0.08)
  opens/s  mouth opening cycles per second (real: ~2)
"""
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import cv2
import soundfile as sf
from scipy.signal import welch, find_peaks

sys.path.insert(0, str(Path(__file__).resolve().parent))
import mediapipe as mp
from mediapipe.tasks import python as mpp
from mediapipe.tasks.python import vision
from lipsync.common import FACE_TASK, SRC_DIR, FPS
from lipsync.audio2mouth import analyze_speech


def track_gap(path):
    fl = vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(
        base_options=mpp.BaseOptions(model_asset_path=str(FACE_TASK)),
        running_mode=vision.RunningMode.VIDEO, num_faces=1))
    cap = cv2.VideoCapture(str(path)); gaps, i = [], 0
    while True:
        ok, f = cap.read()
        if not ok:
            break
        h, w = f.shape[:2]
        r = fl.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB,
                                         data=cv2.cvtColor(f, cv2.COLOR_BGR2RGB)), int(i * 1000 / FPS))
        i += 1
        if r.face_landmarks:
            p = np.array([[q.x * w, q.y * h] for q in r.face_landmarks[0]])
            gaps.append(np.linalg.norm(p[13] - p[14]) / np.linalg.norm(p[33] - p[263]))
        else:
            gaps.append(gaps[-1] if gaps else 0.0)
    fl.close()
    return np.array(gaps)


def loudness(path, n):
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "a.wav"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(path), "-ac", "1", "-ar", "16000",
                        str(wav)], check=True)
        x, sr = sf.read(wav)
    L = analyze_speech(x, sr)["loud"]
    return np.interp(np.arange(n) / FPS, np.arange(len(L)) / 100, L)


def metrics(g, le):
    v = np.abs(np.diff(g)).mean(); a = np.abs(np.diff(g, 2)).mean()
    f, P = welch(g - g.mean(), fs=FPS, nperseg=min(64, len(g)))
    hf = P[f > 4].sum() / P[f > 0.5].sum()
    pk, _ = find_peaks(g, prominence=0.03)
    best = max(((lag, np.corrcoef(le[max(0, lag):len(le) + min(0, lag)],
                                  g[max(0, -lag):len(g) - max(0, lag)])[0, 1]) for lag in range(-4, 5)),
               key=lambda x: x[1])
    return dict(sync=best[1], lag=best[0], accvel=a / v, hf=hf, opens=len(pk) / len(g) * FPS,
                p95=np.percentile(g, 95))


def report(name, m):
    print(f"{name:28s} sync {m['sync']:.2f} (lag {m['lag']:+d})  acc/vel {m['accvel']:.2f}  "
          f"HF>4Hz {m['hf']:.2f}  opens/s {m['opens']:.2f}  open p95 {m['p95']:.3f}")


if __name__ == "__main__":
    vids = [Path(p) for p in sys.argv[1:]]
    ref = sorted(SRC_DIR.glob("*.mp4"))[:1] if "--ref" in sys.argv or not vids else []
    vids = [v for v in vids if v.suffix == ".mp4"]
    for v in ref + vids:
        g = track_gap(v)
        report(("[source] " if v in ref else "") + v.name, metrics(g, loudness(v, len(g))))
