#!/usr/bin/env python3
"""Build (train) the avatar lip-sync model from the clips in avatar_src/.

    python3 build.py            # analyse clips + build the mouth library
    python3 build.py --library  # only rebuild the library from existing tracks
"""
import argparse, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from lipsync.analyze import analyze_all
from lipsync.library import build_library

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("--library", action="store_true", help="skip face tracking, rebuild library only")
a = ap.parse_args()
t = time.time()
if not a.library:
    analyze_all()
build_library()
print(f"done in {time.time() - t:.0f}s -> model/")
