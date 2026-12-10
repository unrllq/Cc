"""Text -> speech with a Google voice.

engine "gtts"   : free Google Translate voice (no key needed)            [default]
engine "google" : Google Cloud Text-to-Speech (Neural2 / WaveNet / Chirp3-HD voices),
                  needs an API key in GOOGLE_TTS_API_KEY (or GOOGLE_API_KEY)
"""
import base64
import json
import os
import re
import subprocess
import urllib.request
from pathlib import Path

DEFAULT_CLOUD_VOICES = {"en": "en-US-Neural2-F", "ru": "ru-RU-Wavenet-E", "de": "de-DE-Neural2-G",
                        "es": "es-US-Neural2-A", "fr": "fr-FR-Neural2-F", "uk": "uk-UA-Wavenet-A"}
CLOUD_LOCALE = {"en": "en-US", "ru": "ru-RU", "de": "de-DE", "es": "es-US", "fr": "fr-FR", "uk": "uk-UA"}


def detect_lang(text):
    if re.search(r"[іїєґІЇЄҐ]", text):
        return "uk"
    if re.search(r"[а-яА-ЯёЁ]", text):
        return "ru"
    if re.search(r"[äöüßÄÖÜ]", text):
        return "de"
    return "en"


def _ffmpeg_to_wav(src, dst, speed=1.0, sr=24000):
    af = []
    if abs(speed - 1.0) > 1e-3:
        af = ["-af", f"atempo={speed:.3f}"]
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(src), *af, "-ac", "1", "-ar", str(sr),
                    "-c:a", "pcm_s16le", str(dst)], check=True)


def synth_gtts(text, lang, out_wav, speed=1.12, tld="com"):
    from gtts import gTTS
    mp3 = Path(out_wav).with_suffix(".mp3")
    gTTS(text, lang=lang, tld=tld).save(str(mp3))
    _ffmpeg_to_wav(mp3, out_wav, speed)
    mp3.unlink(missing_ok=True)


def synth_google_cloud(text, lang, out_wav, voice=None, speed=1.0, pitch=0.0, key=None):
    key = key or os.environ.get("GOOGLE_TTS_API_KEY") or os.environ.get("GOOGLE_API_KEY")
    if not key:
        raise RuntimeError("Google Cloud TTS needs GOOGLE_TTS_API_KEY (or use --engine gtts)")
    voice = voice or DEFAULT_CLOUD_VOICES.get(lang, "en-US-Neural2-F")
    locale = "-".join(voice.split("-")[:2])
    body = {"input": {"text": text},
            "voice": {"languageCode": locale, "name": voice},
            "audioConfig": {"audioEncoding": "LINEAR16", "sampleRateHertz": 24000,
                            "speakingRate": speed, "pitch": pitch}}
    if "Chirp" in voice:            # Chirp voices do not accept pitch
        body["audioConfig"].pop("pitch")
    req = urllib.request.Request(
        f"https://texttospeech.googleapis.com/v1/text:synthesize?key={key}",
        data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        audio = base64.b64decode(json.load(r)["audioContent"])
    raw = Path(out_wav).with_suffix(".raw.wav")
    raw.write_bytes(audio)
    _ffmpeg_to_wav(raw, out_wav, 1.0)
    raw.unlink(missing_ok=True)


def synthesize(text, out_wav, engine="gtts", lang=None, voice=None, speed=None, tld="com"):
    lang = lang or detect_lang(text)
    if engine == "google":
        synth_google_cloud(text, lang, out_wav, voice=voice, speed=speed or 1.0)
    else:
        synth_gtts(text, lang, out_wav, speed=speed or 1.12, tld=tld)
    return lang
