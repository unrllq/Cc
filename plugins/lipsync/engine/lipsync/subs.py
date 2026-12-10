"""Burned-in captions (Reels style): words timed to the detected speech segments."""
import re
import subprocess
import numpy as np

from .audio2mouth import analyze_speech


def speech_segments(wav, sr, min_gap=0.18):
    f = analyze_speech(wav, sr)
    loud = f["loud"]; peak = np.percentile(loud, 97)
    act = loud > peak - 28
    t = np.arange(len(act)) / f["rate"]
    segs, start = [], None
    for i, a in enumerate(act):
        if a and start is None:
            start = t[i]
        if not a and start is not None:
            segs.append([start, t[i]]); start = None
    if start is not None:
        segs.append([start, t[-1]])
    merged = []
    for s in segs:
        if merged and s[0] - merged[-1][1] < min_gap:
            merged[-1][1] = s[1]
        elif s[1] - s[0] > 0.06:
            merged.append(s)
    return merged


def word_times(text, wav, sr, offset=0.0):
    words = text.split()
    segs = speech_segments(wav, sr)
    if not words or not segs:
        return []
    total = sum(e - s for s, e in segs)
    weights = np.array([len(re.sub(r"\W", "", w)) + 1.5 for w in words], float)
    bounds = np.concatenate([[0], np.cumsum(weights) / weights.sum() * total])

    def at(x):  # speech-time -> real time
        acc = 0.0
        for s, e in segs:
            if x <= acc + (e - s):
                return s + (x - acc)
            acc += e - s
        return segs[-1][1]
    return [(w, at(bounds[i]) + offset, at(bounds[i + 1]) + offset) for i, w in enumerate(words)]


def _ass_time(t):
    h, m = int(t // 3600), int(t % 3600 // 60)
    return f"{h}:{m:02d}:{t % 60:05.2f}"


def write_ass(words, path, W, H, per_line=3):
    size = int(H * 0.055)
    head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Inter Display,{size},&H00FFFFFF,&H0000D5FF,&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,{max(3, size // 12)},2,2,40,40,{int(H * 0.22)},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines = []
    for i in range(0, len(words), per_line):
        chunk = words[i:i + per_line]
        for j, (w, s, e) in enumerate(chunk):
            # active word highlighted in yellow
            txt = " ".join(("{\\c&H00D5FF&}" + x.upper() + "{\\c&HFFFFFF&}") if k == j else x.upper()
                           for k, (x, _, _) in enumerate(chunk))
            end = chunk[j + 1][1] if j + 1 < len(chunk) else e + 0.15
            lines.append(f"Dialogue: 0,{_ass_time(s)},{_ass_time(end)},Cap,,0,0,0,,{txt}")
    path.write_text(head + "\n".join(lines) + "\n", encoding="utf-8")


def burn(video_in, video_out, ass_path):
    p = str(ass_path).replace("\\", "/").replace(":", "\\:")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(video_in), "-vf", f"subtitles='{p}'",
                    "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-pix_fmt", "yuv420p",
                    "-c:a", "copy", "-movflags", "+faststart", str(video_out)], check=True)
