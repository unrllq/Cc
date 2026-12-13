"""Word-level alignment: audio -> words.json [{w, t0, t1}] via faster-whisper."""
import json, os, subprocess, sys
import numpy as np
os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
from faster_whisper import WhisperModel

def align(audio, lang="ru", model="small", start=0.0, dur=None):
    cmd = ["ffmpeg", "-v", "error", "-ss", str(start)] + (["-t", str(dur)] if dur else []) + \
          ["-i", audio, "-f", "s16le", "-ac", "1", "-ar", "16000", "-"]
    a = np.frombuffer(subprocess.run(cmd, capture_output=True, check=True).stdout, np.int16).astype(np.float32) / 32768
    m = WhisperModel(model, device="cpu", compute_type="int8")
    segs, _ = m.transcribe(a, language=lang, word_timestamps=True)
    out = []
    for s in segs:
        for w in s.words:
            out.append({"w": w.word.strip(), "t0": round(w.start, 3), "t1": round(w.end, 3)})
    return out

if __name__ == "__main__":
    import argparse
    p = argparse.ArgumentParser()
    p.add_argument("audio"); p.add_argument("-o", required=True)
    p.add_argument("--lang", default="ru"); p.add_argument("--model", default="small")
    p.add_argument("--start", type=float, default=0); p.add_argument("--dur", type=float)
    a = p.parse_args()
    words = align(a.audio, a.lang, a.model, a.start, a.dur)
    json.dump(words, open(a.o, "w"), ensure_ascii=False, indent=0)
    print(len(words), "words")
