#!/usr/bin/env python3
"""Prep talking-head clips for the review edit: 1080×1920 JPEG frames + 48 kHz wav per clip.

  python3 clips.py OUTDIR clip1.mov clip2.mp4 ...
→ OUTDIR/c1/0001.jpg…, OUTDIR/c1.wav, …  and prints frame counts + joins for CFG.
Also writes OUTDIR/sheet_cN.jpg (1 fps contact sheet) — LOOK at it before placing graphics.
"""
import sys, os, subprocess, glob
out = sys.argv[1]; clips = sys.argv[2:]; os.makedirs(out, exist_ok=True)
counts = []
for i, c in enumerate(clips, 1):
    d = os.path.join(out, f'c{i}'); os.makedirs(d, exist_ok=True)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', c, '-map', '0:v:0', '-r', '24', '-vf',
                    'scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1920', '-q:v', '2', f'{d}/%04d.jpg'], check=True)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', c, '-map', '0:a:0?', '-ar', '48000', '-ac', '2', os.path.join(out, f'c{i}.wav')], check=False)
    n = len(glob.glob(f'{d}/*.jpg')); counts.append(n)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', c, '-map', '0:v:0', '-vf', 'fps=1,scale=180:-1,tile=8x3', '-frames:v', '1', os.path.join(out, f'sheet_c{i}.jpg')], check=False)
joins = [sum(counts[:k]) for k in range(1, len(counts))]
print('frames per clip:', counts, ' total:', sum(counts), ' joins:', joins)
