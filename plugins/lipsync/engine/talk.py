#!/usr/bin/env python3
"""Text (or an audio file) -> video of the avatar saying it, lip-synced.

    python3 talk.py "Hey guys, today I'll show you something crazy" -o out.mp4
    python3 talk.py "Привет! Это я." --vertical -o reel.mp4
    python3 talk.py --text-file script.txt --engine google --voice en-US-Neural2-F
    python3 talk.py --audio my_voice.wav -o out.mp4
"""
import argparse, sys, tempfile, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("text", nargs="?", help="what she should say")
ap.add_argument("--text-file", help="read the text from a file")
ap.add_argument("--audio", help="use this audio instead of TTS (wav/mp3/m4a...)")
ap.add_argument("-o", "--out", default="talk.mp4")
ap.add_argument("--engine", choices=["gtts", "google"], default="gtts",
                help="gtts = free Google voice (default); google = Google Cloud TTS (needs GOOGLE_TTS_API_KEY)")
ap.add_argument("--lang", help="en, ru, de, ... (auto-detected if omitted)")
ap.add_argument("--voice", help="Google Cloud voice name, e.g. en-US-Neural2-F, en-US-Chirp3-HD-Aoede")
ap.add_argument("--accent", default="com", help="gtts accent domain: com (US), co.uk, com.au, ca, co.in")
ap.add_argument("--speed", type=float, help="speech speed (gtts default 1.12, cloud 1.0)")
ap.add_argument("--vertical", action="store_true", help="9:16 1080x1920 crop on her face (Reels/TikTok)")
ap.add_argument("--style", type=float, default=1.0, help="mouth expressiveness, 0.7 calm .. 1.4 big")
ap.add_argument("--no-cuts", action="store_true", help="one continuous take (no shot-size cuts)")
ap.add_argument("--subs", action="store_true", help="burn Reels-style captions (needs text)")
ap.add_argument("--seed", type=int, help="fix the random body motion")
a = ap.parse_args()

import numpy as np, soundfile as sf, subprocess
from lipsync.tts import synthesize
from lipsync.render import render

text = a.text
if a.text_file:
    text = Path(a.text_file).read_text(encoding="utf-8").strip()
if not text and not a.audio:
    ap.error("give text, --text-file or --audio")

t0 = time.time()
with tempfile.TemporaryDirectory() as tmp:
    wav = Path(tmp) / "speech.wav"
    if a.audio:
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", a.audio, "-ac", "1", "-ar", "24000",
                        "-c:a", "pcm_s16le", str(wav)], check=True)
        print("audio:", a.audio)
    else:
        lang = synthesize(text, wav, engine=a.engine, lang=a.lang, voice=a.voice, speed=a.speed, tld=a.accent)
        print(f"voice: {a.engine} ({lang})")
    x, sr = sf.read(wav)
    if x.ndim > 1:
        x = x.mean(1)
    out = Path(a.out)
    raw = Path(tmp) / "raw.mp4" if (a.subs and text) else out
    info = render(x, sr, wav, raw, seed=a.seed, style=a.style, vertical=a.vertical, cuts=not a.no_cuts)
    if a.subs and text:
        from lipsync.subs import word_times, write_ass, burn
        W, H = (1080, 1920) if a.vertical else (1248, 704)
        ass = Path(tmp) / "subs.ass"
        write_ass(word_times(text, x, sr, offset=info["lead"]), ass, W, H)
        burn(raw, out, ass)
print(f"saved {a.out}  ({info['duration']:.1f}s video, rendered in {time.time() - t0:.0f}s)")
