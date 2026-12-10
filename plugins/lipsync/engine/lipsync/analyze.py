"""Step 1 of building the avatar: track the face, hands and audio of every source clip.

For every frame of every clip in avatar_src/ this stores
  * 478 face-mesh landmarks (pixels), MediaPipe blendshapes, head pose matrix
  * hand landmarks (to know when a hand covers the face)
  * a tiny grey thumbnail (to find seamless loop / jump points for the base video)
and extracts the speech track as 16 kHz mono wav.
"""
import subprocess
import numpy as np
import cv2
import mediapipe as mp
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision

from .common import FACE_TASK, HAND_TASK, SRC_DIR, MODEL_DIR, FPS, SR


def _face_landmarker():
    opts = vision.FaceLandmarkerOptions(
        base_options=mp_python.BaseOptions(model_asset_path=str(FACE_TASK)),
        running_mode=vision.RunningMode.VIDEO,
        num_faces=1,
        output_face_blendshapes=True,
        output_facial_transformation_matrixes=True,
        min_face_detection_confidence=0.3,
        min_tracking_confidence=0.3,
    )
    return vision.FaceLandmarker.create_from_options(opts)


def _hand_landmarker():
    opts = vision.HandLandmarkerOptions(
        base_options=mp_python.BaseOptions(model_asset_path=str(HAND_TASK)),
        running_mode=vision.RunningMode.VIDEO,
        num_hands=2,
        min_hand_detection_confidence=0.3,
        min_tracking_confidence=0.3,
    )
    return vision.HandLandmarker.create_from_options(opts)


def extract_audio(video_path, wav_path, sr=SR):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(video_path), "-vn", "-ac", "1",
                    "-ar", str(sr), "-c:a", "pcm_s16le", str(wav_path)], check=True)


def analyze_clip(path, log=print):
    cap = cv2.VideoCapture(str(path))
    face, hands = _face_landmarker(), _hand_landmarker()
    lm, bs, mats, hand_pts, thumbs, ok = [], [], [], [], [], []
    bs_names = None
    i = 0
    while True:
        good, frame = cap.read()
        if not good:
            break
        h, w = frame.shape[:2]
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        img = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
        ts = int(i * 1000 / FPS)
        fr = face.detect_for_video(img, ts)
        hr = hands.detect_for_video(img, ts)
        if fr.face_landmarks:
            p = np.array([[q.x * w, q.y * h, q.z * w] for q in fr.face_landmarks[0]], np.float32)
            b = np.array([c.score for c in fr.face_blendshapes[0]], np.float32)
            if bs_names is None:
                bs_names = [c.category_name for c in fr.face_blendshapes[0]]
            m = np.array(fr.facial_transformation_matrixes[0], np.float32)
            ok.append(True)
        else:
            p = np.full((478, 3), np.nan, np.float32)
            b = np.full(52, np.nan, np.float32)
            m = np.full((4, 4), np.nan, np.float32)
            ok.append(False)
        hp = np.full((2, 21, 2), np.nan, np.float32)
        for k, hl in enumerate(hr.hand_landmarks[:2]):
            hp[k] = [[q.x * w, q.y * h] for q in hl]
        lm.append(p); bs.append(b); mats.append(m); hand_pts.append(hp)
        thumbs.append(cv2.resize(cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY), (96, 54),
                                 interpolation=cv2.INTER_AREA))
        i += 1
    cap.release()
    face.close(); hands.close()
    log(f"  {path.name}: {i} frames, face found in {sum(ok)}")
    return dict(lm=np.stack(lm), bs=np.stack(bs), mat=np.stack(mats), hands=np.stack(hand_pts),
                thumb=np.stack(thumbs), ok=np.array(ok), bs_names=np.array(bs_names),
                size=np.array([w, h]))


def analyze_all(log=print):
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    clips = sorted(SRC_DIR.glob("*.mp4"))
    if not clips:
        raise SystemExit(f"no clips in {SRC_DIR}")
    log(f"analyzing {len(clips)} clips")
    for ci, c in enumerate(clips):
        d = analyze_clip(c, log)
        extract_audio(c, MODEL_DIR / f"{c.stem}.wav")
        np.savez_compressed(MODEL_DIR / f"{c.stem}.track.npz", clip=c.name, **d)
    return clips
