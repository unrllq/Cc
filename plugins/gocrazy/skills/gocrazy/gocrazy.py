#!/usr/bin/env python3
"""GOCRAZY — timeline.json -> 1440p30 master -> parts <= 95 MB.

  gocrazy.py setup                        3D-кит пропсов (~/props-kit), проверка Playwright/ffmpeg
  gocrazy.py props list деньги | info ID  поиск 3D-пропсов (каталог props kit)
  gocrazy.py voice JOB script.txt [--voice zlata] [--speed 1.0]   закадр (OmniVoice, голос zlata) + words.json
  gocrazy.py align AUDIO -o words.json [--start S --dur D]
  gocrazy.py music JOB [--mood investigation] [--prompt "..."] [--bpm 95] [--seed 7]   трек ACE-Step под длину ролика
  gocrazy.py sfx list | build | mix JOB    библиотека саунд-дизайна, микс голос+музыка+SFX (cache/mix.wav)
  gocrazy.py prep JOB                      media -> frame sequences (cache/media)
  gocrazy.py stills JOB 1.5 4 9.2 ...      key frames + contact sheet (cache/stills/sheet.jpg)
  gocrazy.py render JOB [-o out.mp4] [--workers 4] [--fresh]
  gocrazy.py split FILE [--max-mb 95]
"""
import argparse, hashlib, json, math, os, shutil, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
VIDEO = {".mp4", ".mov", ".webm", ".mkv", ".m4v"}


def sh(cmd, **kw):
    return subprocess.run(cmd, check=True, **kw)


def load(job):
    job = Path(job).resolve()
    return job, json.loads((job / "timeline.json").read_text())


def probe_dur(p):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)],
                         capture_output=True, text=True).stdout.strip()
    return float(out or 0)


HOST = HERE / "assets" / "host"


def resolve_src(job, src):
    """'host:dolphin_a' -> assets/host/dolphin_a.mp4|.png ; otherwise path relative to the job dir."""
    if src.startswith("host:"):
        n = src[5:]
        far = Path.home() / "gocrazy-src"                     # the light package has no clips: they live in the branch
        for d in (HOST, far / "skills" / "gocrazy" / "assets" / "host"):
            if d != HOST and not d.exists():
                print("host clips: cloning unrllq/cc#gocrazy (~190 MB, once)")
                sh(["git", "clone", "-q", "--depth", "1", "-b", "gocrazy", "https://github.com/unrllq/cc", str(far)])
            for ext in (".mp4", ".png", ".jpg"):
                if (d / (n + ext)).exists():
                    return d / (n + ext)
        sys.exit(f"no host clip {n} (see assets/host/host.json)")
    return (job / src).resolve()


def prep(job_dir):
    job, tl = load(job_dir)
    fps = tl.get("fps", 30)
    cache = job / "cache" / "media"
    cache.mkdir(parents=True, exist_ok=True)
    idx_p = job / "cache" / "media.json"
    idx = json.loads(idx_p.read_text()) if idx_p.exists() else {}
    for name, src in tl.get("media", {}).items():
        sp = resolve_src(job, src)
        if sp.suffix.lower() in VIDEO:
            d = cache / name
            stamp = f"{sp}:{sp.stat().st_mtime}:{fps}"
            if idx.get(name, {}).get("stamp") == stamp and d.exists():
                continue
            shutil.rmtree(d, ignore_errors=True); d.mkdir()
            sh(["ffmpeg", "-v", "error", "-i", str(sp), "-vf", f"fps={fps},scale=1600:-2:flags=lanczos", "-q:v", "2", str(d / "%05d.jpg")])
            n = len(list(d.glob("*.jpg")))
            idx[name] = {"type": "seq", "path": os.path.relpath(d, job), "n": n, "fps": fps, "stamp": stamp}
            print(f"  media {name}: {n} frames")
        else:
            idx[name] = {"type": "img", "path": os.path.relpath(sp, job)}
    idx_p.write_text(json.dumps(idx, indent=1))
    return idx


def node(job, *args):
    sh(["node", str(HERE / "render.cjs"), str(job), *args])


def stills(job_dir, times, workers=4):
    job, tl = load(job_dir)
    prep(job)
    d = job / "cache" / "stills"
    shutil.rmtree(d, ignore_errors=True)
    node(job, "--stills", ",".join(str(t) for t in times), "--workers", str(workers), "--force")
    files = sorted(d.glob("s_*.jpg"))
    cols = 3 if len(files) > 4 else 2
    rows = math.ceil(len(files) / cols)
    sh(["ffmpeg", "-v", "error", "-y", "-pattern_type", "glob", "-i", str(d / "s_*.jpg"), "-vf",
        f"scale=960:-2,pad=iw+12:ih+12:6:6:black,tile={cols}x{rows}", "-frames:v", "1", "-q:v", "3", str(d / "sheet.jpg")])
    print(d / "sheet.jpg")
    return files


def tl_hash(job, tl):
    vis = {k: v for k, v in tl.items() if k not in ("music", "sfx")}   # sound changes don't re-render frames
    vis["items"] = [{k: v for k, v in i.items() if k != "sfx"} for i in tl.get("items", [])]
    h = hashlib.sha1(json.dumps(vis, sort_keys=True).encode())
    for f in sorted((HERE / "runtime").glob("*.*")):
        h.update(f.read_bytes())
    return h.hexdigest()


def render(job_dir, out=None, workers=4, fresh=False, max_mb=95):
    job, tl = load(job_dir)
    prep(job)
    fps, dur = tl.get("fps", 30), tl["duration"]
    frames = job / "cache" / "frames"
    hp = job / "cache" / "frames.hash"
    hsh = tl_hash(job, tl)
    if fresh or (hp.exists() and hp.read_text() != hsh):
        shutil.rmtree(frames, ignore_errors=True)
    frames.mkdir(parents=True, exist_ok=True)
    hp.write_text(hsh)
    node(job, "--frames", "--workers", str(workers))
    out = Path(out or job / (tl.get("name", "studio") + ".mp4")).resolve()
    cmd = ["ffmpeg", "-v", "error", "-y", "-framerate", str(fps), "-i", str(frames / "%05d.jpg")]
    a = None
    if tl.get("audio") or tl.get("music") or tl.get("sfx", "auto") != "off":
        mixf, ev = sound(job, tl)
        a = {"start": 0}
        cmd += ["-t", str(dur), "-i", str(mixf)]
    cmd += ["-c:v", "libx264", "-preset", "slow", "-crf", str(tl.get("crf", 16)), "-pix_fmt", "yuv420p",
            "-force_key_frames", "expr:gte(t,n_forced*2)", "-r", str(fps)]
    if a:
        cmd += ["-c:a", "aac", "-b:a", "256k", "-shortest"]
    cmd += ["-movflags", "+faststart", str(out)]
    sh(cmd)
    mb = out.stat().st_size / 1e6
    print(f"{out}  {mb:.1f} MB  {probe_dur(out):.2f}s")
    parts = split(out, max_mb) if mb > max_mb else [out]
    return out, parts


def sound(job, tl):
    """voice + music (ducked) + auto/explicit SFX -> cache/mix.wav at -14 LUFS"""
    sys.path.insert(0, str(HERE / "tools"))
    import audio
    out = job / "cache" / "mix.wav"; out.parent.mkdir(parents=True, exist_ok=True)
    out, ev = audio.mix(job, tl, resolve_src, out)
    print(f"mix: {len(ev)} sfx" + (", music" if tl.get("music") else "") + f" -> {out}")
    return out, ev


MOODS = {   # style captions for ACE-Step: genre/instruments/mood only, never artist names
    "investigation": ("dark investigative documentary score, pulsing analog synth bass, ticking percussion, tense, minimal, cinematic, instrumental", 95),
    "tension":       ("suspense thriller underscore, low drones, heartbeat kick, dissonant strings, slow build, instrumental", 80),
    "money":         ("confident dark trap beat, deep 808 bass, crisp hi-hats, luxury synth pads, swagger, instrumental", 140),
    "hype":          ("aggressive phonk, distorted 808, cowbell melody, fast hi-hats, energetic, instrumental", 150),
    "luxury":        ("deep house, smooth bassline, airy pads, sophisticated night drive, instrumental", 120),
    "chill":         ("lofi chillhop, warm rhodes, soft dusty drums, relaxed, instrumental", 85),
    "epic":          ("cinematic hybrid trailer music, big drums, brass hits, rising strings, instrumental", 100),
    "funny":         ("quirky playful pizzicato, light percussion, comedic, bouncy, instrumental", 110),
}


def music_gen_dir():
    out = subprocess.run("find / -path '*/music-gen/scripts/gen.py' -not -path '/proc/*' 2>/dev/null | head -1",
                         shell=True, capture_output=True, text=True).stdout.strip()
    if not out:
        sys.exit("music-gen skill not found (plugin music-gen)")
    return Path(out).parent.parent


def music(job_dir, mood="investigation", prompt=None, bpm=None, seed=-1, dur=None, gain=-17, out_name="music.wav"):
    """ACE-Step instrumental bed, length = video, wired into timeline.json as ducked music."""
    job = Path(job_dir).resolve()
    tp = job / "timeline.json"
    tl = json.loads(tp.read_text()) if tp.exists() else {}
    mg = music_gen_dir()
    ace = Path.home() / "ace" / "bin" / "python"
    if not ace.exists():
        sh(["bash", str(mg / "scripts" / "setup.sh")])
    cap, mbpm = MOODS.get(mood, MOODS["investigation"])
    cap = prompt or cap
    d = dur or min(600, (tl.get("duration") or 60) + 2)
    out = job / out_name
    cmd = [str(ace), "-I", str(mg / "scripts" / "gen.py"), "--prompt", cap, "--duration", str(round(d, 1)),
           "--bpm", str(bpm or mbpm), "--seed", str(seed), "--out", str(out)]
    print(f"music: {mood} {d:.0f}s (~{d * 3 / 60 + 0.5:.0f} min on CPU)")
    sh(cmd, env=dict(os.environ, HF_HUB_DISABLE_XET="1"), cwd=str(Path.home()))
    if tp.exists():
        tl = json.loads(tp.read_text())   # re-read: the storyboard may have been written while music generated
        tl["music"] = {"src": out_name, "gain": gain, "duck": 0.65, "fadeIn": 1.5, "fadeOut": 2.5}
        tp.write_text(json.dumps(tl, ensure_ascii=False, indent=1))
    print("->", out)


def split(f, max_mb=95):
    f = Path(f).resolve()
    size, dur = f.stat().st_size / 1e6, probe_dur(f)
    n = math.ceil(size / (max_mb * 0.92))
    seg = dur / n
    d = f.parent / (f.stem + "_parts")
    shutil.rmtree(d, ignore_errors=True); d.mkdir()
    parts = []
    for i in range(n):
        p = d / f"{f.stem}_part{i + 1}of{n}.mp4"
        sh(["ffmpeg", "-v", "error", "-y", "-ss", f"{i * seg:.3f}", "-i", str(f), "-t", f"{seg:.3f}", "-c", "copy",
            "-avoid_negative_ts", "make_zero", "-movflags", "+faststart", str(p)])
        parts.append(p)
        print(f"  {p.name}  {p.stat().st_size / 1e6:.1f} MB")
    return parts


KIT = Path(os.environ.get("PROPS_KIT", Path.home() / "props-kit"))
KIT_REPO = "https://github.com/unrllq/cc"


def setup():
    if not (KIT / "catalog.json").exists():
        print("cloning props kit (unrllq/cc#props, ~420 MB) ->", KIT)
        sh(["git", "clone", "-q", "--depth", "1", "--branch", "props", KIT_REPO, str(KIT)])
    n = len(json.loads((KIT / "catalog.json").read_text())["props"])
    print(f"props kit: {n} models at {KIT}")
    sh(["node", "-e", "require('playwright');console.log('playwright ok')"])
    sh(["ffmpeg", "-v", "error", "-version"], stdout=subprocess.DEVNULL)
    print("ffmpeg ok\nOmniVoice:", "ok" if OV_PY.exists() else "installs on first `voice`")


def props(args):
    if not (KIT / "catalog.json").exists():
        setup()
    sh([sys.executable, str(KIT / "tools" / "props.py"), *args])


DEFAULT_VOICE = "zlata"   # закадр STUDIO по умолчанию (скилл voice-clone)
OV_PY = Path.home() / "ov" / "bin" / "python"


def voice_clone_dir():
    for root in [Path.home() / ".claude", Path("/root/.claude"), Path("/")]:
        for p in root.rglob("voice-clone/scripts/clone.py") if root != Path("/") else []:
            return p.parent.parent
    out = subprocess.run("find / -path '*/voice-clone/scripts/clone.py' -not -path '/proc/*' 2>/dev/null | head -1",
                         shell=True, capture_output=True, text=True).stdout.strip()
    if not out:
        sys.exit("voice-clone skill not found")
    return Path(out).parent.parent


def ensure_ov():
    if OV_PY.exists():
        return
    print("installing OmniVoice (~2 min, once per session)")
    sh([sys.executable, "-m", "venv", str(OV_PY.parent.parent)])
    pip = str(OV_PY.parent / "pip")
    sh([pip, "install", "-q", "torch", "torchaudio", "--index-url", "https://download.pytorch.org/whl/cpu"])
    sh([pip, "install", "-q", "omnivoice==0.2.1", "soundfile", "librosa"])


def voice(job_dir, script, name=DEFAULT_VOICE, speed=None, lang="ru"):
    """Script (with [excited]/[slow]/[whisper]... tags) -> JOB/voice.wav -> JOB/words.json, wired into timeline.json."""
    job = Path(job_dir).resolve(); job.mkdir(parents=True, exist_ok=True)
    out = job / "voice.wav"
    if name.startswith("file:"):                      # Sergey's own recording
        sh(["ffmpeg", "-v", "error", "-y", "-i", str(Path(name[5:]).resolve()), "-ac", "1", "-ar", "48000", str(out)])
    else:
        ensure_ov()
        vc = voice_clone_dir()
        cmd = [str(OV_PY), "-I", str(vc / "scripts" / "clone.py"), "--voice", name, "--text-file", str(Path(script).resolve()), "--out", str(out)]
        if speed: cmd += ["--speed", str(speed)]
        env = dict(os.environ, HF_HUB_DISABLE_XET="1")
        sh(cmd, env=env)
    # loudness to -14 LUFS for the master
    tmp = job / "voice.norm.wav"
    sh(["ffmpeg", "-v", "error", "-y", "-i", str(out), "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000", str(tmp)])
    tmp.replace(out)
    sys.path.insert(0, str(HERE / "tools"))
    from align import align
    words = align(str(out), lang)
    (job / "words.json").write_text(json.dumps(words, ensure_ascii=False, indent=0))
    dur = probe_dur(out)
    tp = job / "timeline.json"
    tl = json.loads(tp.read_text()) if tp.exists() else {"name": job.name, "fps": 30, "items": []}
    tl["audio"] = {"src": "voice.wav", "start": 0}
    tl["words"] = "words.json"
    tl["duration"] = round(dur + 0.6, 2)
    tp.write_text(json.dumps(tl, ensure_ascii=False, indent=1))
    print(f"voice {name}: {dur:.1f}s, {len(words)} words -> {out}")
    for i, w in enumerate(words):
        print(f"{i}:{w['w']}@{w['t0']}", end="  ")
    print()


def main():
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest="cmd", required=True)
    a = sp.add_parser("align"); a.add_argument("audio"); a.add_argument("-o", required=True)
    a.add_argument("--lang", default="ru"); a.add_argument("--model", default="small")
    a.add_argument("--start", type=float, default=0); a.add_argument("--dur", type=float)
    sp.add_parser("setup")
    pr = sp.add_parser("props"); pr.add_argument("args", nargs=argparse.REMAINDER)
    v = sp.add_parser("voice"); v.add_argument("job"); v.add_argument("script")
    v.add_argument("--voice", default=DEFAULT_VOICE, help="zlata (default) | lizie | adriana | serhii | file:path.wav")
    v.add_argument("--speed", type=float); v.add_argument("--lang", default="ru")
    m = sp.add_parser("music"); m.add_argument("job"); m.add_argument("--mood", default="investigation", help=",".join(MOODS))
    m.add_argument("--prompt"); m.add_argument("--bpm", type=int); m.add_argument("--seed", type=int, default=-1)
    m.add_argument("--dur", type=float); m.add_argument("--gain", type=float, default=-17); m.add_argument("--name", default="music.wav")
    fx = sp.add_parser("sfx"); fx.add_argument("action", choices=["list", "build", "mix"]); fx.add_argument("job", nargs="?")
    p = sp.add_parser("prep"); p.add_argument("job")
    s = sp.add_parser("stills"); s.add_argument("job"); s.add_argument("times", nargs="+", type=float)
    r = sp.add_parser("render"); r.add_argument("job"); r.add_argument("-o"); r.add_argument("--workers", type=int, default=4)
    r.add_argument("--fresh", action="store_true"); r.add_argument("--max-mb", type=float, default=95)
    x = sp.add_parser("split"); x.add_argument("file"); x.add_argument("--max-mb", type=float, default=95)
    g = ap.parse_args()
    if g.cmd == "align":
        sys.path.insert(0, str(HERE / "tools"))
        from align import align
        w = align(g.audio, g.lang, g.model, g.start, g.dur)
        Path(g.o).write_text(json.dumps(w, ensure_ascii=False, indent=0))
        print(len(w), "words")
    elif g.cmd == "setup":
        setup()
    elif g.cmd == "props":
        props(g.args)
    elif g.cmd == "voice":
        voice(g.job, g.script, g.voice, g.speed, g.lang)
    elif g.cmd == "music":
        music(g.job, g.mood, g.prompt, g.bpm, g.seed, g.dur, g.gain, g.name)
    elif g.cmd == "sfx":
        sys.path.insert(0, str(HERE / "tools"))
        import sfx as K
        if g.action == "list":
            print(" ".join(K.SOUNDS))
        elif g.action == "build":
            print(K.build())
        else:
            job, tl = load(g.job)
            out, ev = sound(job, tl)
            for t, n, gg in ev:
                print(f"{t:7.2f}  {n:12s} {gg:+d} dB")
    elif g.cmd == "prep":
        prep(g.job)
    elif g.cmd == "stills":
        stills(g.job, g.times)
    elif g.cmd == "render":
        render(g.job, g.o, g.workers, g.fresh, g.max_mb)
    elif g.cmd == "split":
        split(g.file, g.max_mb)


if __name__ == "__main__":
    main()
