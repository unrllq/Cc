"""video -> 3D body landmarks (MediaPipe Pose, runs locally). track.py video model.task out.json start dur"""
import json, subprocess, sys
import numpy as np, mediapipe as mp
from mediapipe.tasks import python as P
from mediapipe.tasks.python import vision as V
src, model, out, start, dur = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], sys.argv[5]
w, h = (int(x) for x in subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0:s=x', src]).decode().strip().split('\n')[0].split('x')[:2])
k = min(1, 720 / max(w, h)); W, H = int(w * k) // 2 * 2, int(h * k) // 2 * 2
probe = subprocess.check_output(['ffmpeg', '-v', 'error', '-ss', start, '-t', dur, '-i', src, '-vf', f'fps=30,scale={W}:{H}' if w * h else '', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'])
fr = np.frombuffer(probe, np.uint8).reshape(-1, H, W, 3)
lm = V.PoseLandmarker.create_from_options(V.PoseLandmarkerOptions(base_options=P.BaseOptions(model_asset_path=model), running_mode=V.RunningMode.VIDEO, min_pose_detection_confidence=.4, min_tracking_confidence=.4))
res, seen = [], 0
for i, f in enumerate(fr):
    r = lm.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB, data=f.copy()), i * 33)
    if r.pose_world_landmarks:
        seen += 1; res.append([[p.x, -p.y, -p.z, p.visibility] for p in r.pose_world_landmarks[0]])
    else:
        res.append(None)
json.dump({'fps': 30, 'frames': res}, open(out, 'w')); print(f'[mocap] человек найден в {seen} из {len(fr)} кадров')
