"""Озвучка/клон голоса через OmniVoice (CPU), с интонациями.

  python clone.py --voice lizie --text "текст" --out out.mp3
  python clone.py --voice lizie --text-file script.txt --out voice.mp3
  python clone.py --ref ref.wav --ref-text "что звучит в образце" --text "..." --lang de --out out.mp3
  python clone.py --instruct "female, young adult, low pitch" --text "..." --seed 7 --out out.wav

Интонации — теги прямо в тексте, действуют до следующего тега интонации:
  [normal] [slow] [fast] [angry] [whisper] [soft] [excited]
  «[whisper] Это секрет. [angry] ХВАТИТ листать! [normal] Ну ладно.»
Остальные теги ([smirk], [cam:…]), строки @… и ударения + вычищаются сами.
"""
import argparse, json, os, re, subprocess, sys, tempfile, time
import numpy as np, soundfile as sf, torch
from omnivoice import OmniVoice

HERE = os.path.dirname(os.path.abspath(__file__))
VOICES = HERE

# speed — темп, gain — громкость относительно обычной речи
MOODS = {
    "normal":  dict(speed=None, gain=1.0),
    "slow":    dict(speed=0.72, gain=0.95),
    "fast":    dict(speed=1.4,  gain=1.0),
    "angry":   dict(speed=1.15, gain=1.35, shout=True),
    "excited": dict(speed=1.2,  gain=1.2,  shout=True),
    "soft":    dict(speed=0.9,  gain=0.7),
    "whisper": dict(speed=0.95, gain=0.75, whisper=True),
}
MOOD_RE = re.compile(r"\[(%s)\]" % "|".join(MOODS), re.I)

ap = argparse.ArgumentParser()
ap.add_argument("--voice", help="имя голоса из voices/ (lizie, adriana, serhii…)")
ap.add_argument("--ref"); ap.add_argument("--ref-text")
ap.add_argument("--text"); ap.add_argument("--text-file")
ap.add_argument("--lang", default=None)
ap.add_argument("--instruct", help="голос по описанию (без образца)")
ap.add_argument("--mood", default="normal", choices=list(MOODS), help="интонация по умолчанию")
ap.add_argument("--speed", type=float, help="общий множитель темпа")
ap.add_argument("--steps", type=int, default=16)
ap.add_argument("--seed", type=int, default=1234)
ap.add_argument("--pause", type=float, default=0.22, help="пауза между фразами, с")
ap.add_argument("--mood-pause", type=float, default=0.4, help="пауза при смене интонации, с")
ap.add_argument("--out", default="out.wav")
a = ap.parse_args()

text = open(a.text_file, encoding="utf-8").read() if a.text_file else a.text
if not text: sys.exit("нужен --text или --text-file")
text = "\n".join(l for l in text.splitlines() if not l.strip().startswith("@"))

ref, ref_text, lang, whisper_instruct = a.ref, a.ref_text, a.lang, "whisper"
if a.voice:
    meta = json.load(open(os.path.join(VOICES, "voices.json"), encoding="utf-8"))
    if a.voice not in meta: sys.exit(f"нет голоса {a.voice}; есть: {', '.join(meta)}")
    v = meta[a.voice]
    ref = os.path.join(VOICES, v["file"]); ref_text = v["ref_text"]
    lang = lang or v.get("lang")
    whisper_instruct = v.get("whisper", whisper_instruct)
elif a.instruct:
    whisper_instruct = a.instruct + ", whisper"

# ── разбор: куски (интонация, текст) ──
def clean(t):
    t = re.sub(r"\[[^\]]*\]", " ", t).replace("+", "")
    return re.sub(r"\s+", " ", t).strip()

segments, mood = [], a.mood.lower()
pos = 0
for m in list(MOOD_RE.finditer(text)) + [None]:
    end = m.start() if m else len(text)
    part = text[pos:end]
    for sent in re.split(r"(?<=[.!?…])\s+|\n+", part):
        s = clean(sent)
        if s:
            segments.append([mood, s])
    if m:
        mood = m.group(1).lower(); pos = m.end()

# склеить соседние фразы одной интонации до ~220 символов
chunks = []
for md, s in segments:
    if chunks and chunks[-1][0] == md and len(chunks[-1][1]) + len(s) <= 220:
        chunks[-1][1] += " " + s
    else:
        chunks.append([md, s])
if not chunks: sys.exit("пустой текст")

t = time.time()
m = OmniVoice.from_pretrained("k2-fsa/OmniVoice", device_map="cpu", dtype=torch.float32)
sr = m.sampling_rate
prompt = m.create_voice_clone_prompt(ref_audio=ref, ref_text=ref_text) if ref else None
print(f"load {time.time()-t:.1f}s, {len(chunks)} кусков: " + " ".join(c[0] for c in chunks), flush=True)

def voiced_share(w):
    import librosa
    y = librosa.resample(np.asarray(w, np.float32), orig_sr=sr, target_sr=16000)
    _, vf, _ = librosa.pyin(y, fmin=80, fmax=600, sr=16000)
    return float(np.mean(vf))

def rms(w):
    return float(np.sqrt(np.mean(np.square(w)))) + 1e-9

TARGET = 0.07
out, prev = [], None
for i, (md, c) in enumerate(chunks):
    p = MOODS[md]
    sp = (p["speed"] or 1.0) * (a.speed or 1.0)
    kw = dict(text=c, language=lang, num_step=a.steps)
    if sp != 1.0: kw["speed"] = sp
    if p.get("shout") and not c.rstrip().endswith(("!", "?")):
        kw["text"] = c.rstrip(".… ") + "!"
    t = time.time()
    if p.get("whisper"):
        # клон не шепчет — шёпот голосом по описанию, проверка что тона нет
        best = None
        for k in range(4):
            torch.manual_seed(a.seed + 97 * i + k)
            w = m.generate(instruct=whisper_instruct, **kw)[0]
            vs = voiced_share(w)
            if best is None or vs < best[0]: best = (vs, w)
            if vs < 0.2: break
        w = best[1]
        note = f" (тон {int(best[0]*100)}%)"
    else:
        torch.manual_seed(a.seed + 97 * i)
        if prompt is not None: kw["voice_clone_prompt"] = prompt
        if a.instruct: kw["instruct"] = a.instruct
        w = m.generate(**kw)[0]
        note = ""
    w = np.asarray(w, np.float32) * (TARGET * p["gain"] / rms(w))
    print(f"[{i+1}/{len(chunks)}] {md}: {len(w)/sr:.1f}s за {time.time()-t:.0f}s{note}", flush=True)
    if prev is not None:
        gap = a.mood_pause if prev != md else a.pause
        out.append(np.zeros(int(sr * gap), np.float32))
    out.append(w); prev = md

wav = np.concatenate(out)
wav = wav / max(1e-6, np.abs(wav).max()) * 0.92

if a.out.lower().endswith(".wav"):
    sf.write(a.out, wav, sr)
else:
    tmp = tempfile.mktemp(suffix=".wav"); sf.write(tmp, wav, sr)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", tmp, "-b:a", "192k", a.out], check=True)
    os.remove(tmp)
print(f"готово -> {a.out} ({len(wav)/sr:.1f}s)")
