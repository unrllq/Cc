#!/usr/bin/env bash
# One-time setup: Python deps + ffmpeg. Safe to run again.
set -e
cd "$(dirname "$0")"
command -v ffmpeg >/dev/null || { echo "install ffmpeg first (brew install ffmpeg / apt-get install ffmpeg)"; exit 1; }
python3 -m pip install -q numpy scipy opencv-python-headless soundfile gtts
echo "ok: ready. Try: python3 talk.py \"Hey guys!\" -o hello.mp4"
