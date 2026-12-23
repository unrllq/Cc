#!/usr/bin/env python
"""ACE-Step 1.5 text->music on CPU (DiT turbo only, no LM)."""
import argparse, os, sys, time, shutil, glob
ap = argparse.ArgumentParser()
ap.add_argument("--repo", default=os.path.expanduser("~/ace-step"))
ap.add_argument("--prompt", required=True, help="style caption, English tags")
ap.add_argument("--lyrics", default="[Instrumental]")
ap.add_argument("--lyrics-file")
ap.add_argument("--lang", default="en")
ap.add_argument("--duration", type=float, default=30)
ap.add_argument("--bpm", type=int)
ap.add_argument("--key", default="")
ap.add_argument("--steps", type=int, default=8)
ap.add_argument("--seed", type=int, default=-1)
ap.add_argument("--model", default="acestep-v15-turbo")
ap.add_argument("--out", default="track.mp3")
a = ap.parse_args()
for _k in ("lyrics_file", "out"):
    if getattr(a, _k): setattr(a, _k, os.path.abspath(os.path.expanduser(getattr(a, _k))))
os.environ.setdefault("ACESTEP_INIT_LLM", "false")
os.environ.setdefault("HF_HUB_DISABLE_XET", "1")      # the xet host is closed in cloud sessions: plain HTTPS download works
sys.path.insert(0, a.repo); os.chdir(a.repo)
import torch; torch.set_num_threads(os.cpu_count())
from acestep.handler import AceStepHandler
from acestep.llm_inference import LLMHandler
from acestep.inference import GenerationParams, GenerationConfig, generate_music
lyrics = open(a.lyrics_file).read() if a.lyrics_file else a.lyrics
instr = lyrics.strip().lower() in ("", "[instrumental]")
t = time.time()
dit = AceStepHandler()
msg, ok = dit.initialize_service(project_root=a.repo, config_path=a.model, device="cpu")
print("init:", msg[:300] if isinstance(msg, str) else msg, ok, f"{time.time()-t:.0f}s", flush=True)
if not ok: sys.exit(1)
p = GenerationParams(caption=a.prompt, lyrics=lyrics, instrumental=instr, vocal_language=a.lang,
                     duration=a.duration, bpm=a.bpm, keyscale=a.key, inference_steps=a.steps,
                     seed=a.seed, thinking=False)
fmt = os.path.splitext(a.out)[1].lstrip(".").lower() or "mp3"
c = GenerationConfig(batch_size=1, audio_format=fmt if fmt in ("mp3","wav","flac") else "mp3",
                     use_random_seed=a.seed < 0, seeds=None if a.seed < 0 else [a.seed])
tmp = os.path.abspath(a.out) + "_tmp"; os.makedirs(tmp, exist_ok=True)
t = time.time()
r = generate_music(dit, LLMHandler(), p, c, save_dir=tmp)
if not r.success: print("ERROR:", r.error); sys.exit(1)
src = r.audios[0]["path"]; shutil.move(src, os.path.abspath(a.out)); shutil.rmtree(tmp, ignore_errors=True)
print(f"OK {a.out} seed={r.audios[0].get('params',{}).get('seed')} gen {time.time()-t:.0f}s")
