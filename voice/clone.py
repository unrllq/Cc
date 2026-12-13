"""Озвучка/клон голоса через OmniVoice (CPU).

  python clone.py --voice lizie --text "текст" --lang ru --out out.mp3
  python clone.py --ref ref.wav --ref-text "что звучит в образце" --text "..." --out out.wav
  python clone.py --instruct "female, young adult, low pitch" --text "..." --seed 7 --out out.wav
  --text-file script.txt  — длинный текст из файла (режется на куски автоматически)
Голоса по имени лежат в ../voices/<имя>.wav + voices.json (ref_text, lang).
"""
import argparse, json, os, re, subprocess, sys, tempfile, time
import numpy as np, soundfile as sf, torch
from omnivoice import OmniVoice

HERE = os.path.dirname(os.path.abspath(__file__))
VOICES = HERE

ap = argparse.ArgumentParser()
ap.add_argument("--voice", help="имя голоса из voices/ (lizie, adriana, serhii…)")
ap.add_argument("--ref"); ap.add_argument("--ref-text")
ap.add_argument("--text"); ap.add_argument("--text-file")
ap.add_argument("--lang", default=None)
ap.add_argument("--instruct"); ap.add_argument("--speed", type=float)
ap.add_argument("--steps", type=int, default=16)
ap.add_argument("--seed", type=int, default=1234)
ap.add_argument("--pause", type=float, default=0.22, help="пауза между кусками, с")
ap.add_argument("--out", default="out.wav")
a = ap.parse_args()

text = open(a.text_file, encoding="utf-8").read() if a.text_file else a.text
if not text: sys.exit("нужен --text или --text-file")
# убрать ударения-плюсы и теги [..]/@заголовки, если скормили сценарий Лизи
text = "\n".join(l for l in text.splitlines() if not l.strip().startswith("@"))
text = re.sub(r"\[[^\]]*\]", "", text).replace("+", "")
text = re.sub(r"[ \t]+", " ", text).strip()

ref, ref_text, lang = a.ref, a.ref_text, a.lang
if a.voice:
    meta = json.load(open(os.path.join(VOICES, "voices.json"), encoding="utf-8"))
    if a.voice not in meta: sys.exit(f"нет голоса {a.voice}; есть: {', '.join(meta)}")
    v = meta[a.voice]
    ref = os.path.join(VOICES, v["file"]); ref_text = v["ref_text"]
    lang = lang or v.get("lang")

# куски: по предложениям, до ~220 символов
sents = re.split(r"(?<=[.!?…])\s+|\n+", text)
chunks, cur = [], ""
for s in (x.strip() for x in sents):
    if not s: continue
    if cur and len(cur) + len(s) > 220: chunks.append(cur); cur = s
    else: cur = (cur + " " + s).strip()
if cur: chunks.append(cur)

t = time.time()
m = OmniVoice.from_pretrained("k2-fsa/OmniVoice", device_map="cpu", dtype=torch.float32)
print(f"load {time.time()-t:.1f}s, {len(chunks)} кусков", flush=True)
sr = m.sampling_rate
prompt = m.create_voice_clone_prompt(ref_audio=ref, ref_text=ref_text) if ref else None
out = []
for i, c in enumerate(chunks):
    torch.manual_seed(a.seed + i)
    kw = dict(text=c, language=lang, num_step=a.steps)
    if prompt is not None: kw["voice_clone_prompt"] = prompt
    if a.instruct: kw["instruct"] = a.instruct
    if a.speed: kw["speed"] = a.speed
    t = time.time()
    w = m.generate(**kw)[0]
    print(f"[{i+1}/{len(chunks)}] {len(w)/sr:.1f}s за {time.time()-t:.0f}s", flush=True)
    out.append(w); out.append(np.zeros(int(sr * a.pause), dtype=w.dtype))
wav = np.concatenate(out[:-1])

if a.out.lower().endswith(".wav"):
    sf.write(a.out, wav, sr)
else:
    tmp = tempfile.mktemp(suffix=".wav"); sf.write(tmp, wav, sr)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", tmp, "-b:a", "192k", a.out], check=True)
    os.remove(tmp)
print(f"готово -> {a.out} ({len(wav)/sr:.1f}s)")
