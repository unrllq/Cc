#!/usr/bin/env python3
"""PROPS kit CLI.  python3 ~/props-kit/tools/props.py <cmd> ...

  setup                         npm i puppeteer-core (needed for rendering), checks Chrome/ffmpeg
  list [query] [--cat CAT]      search catalog (ru/en tags, id)
  info ID                       full catalog entry (size, anims, parts)
  path ID                       absolute path to the .glb
  still ID -o out.png           render one prop (transparent PNG by default)
  spin ID -o out.mov            turntable (mov=ProRes4444 alpha, webm=VP9 alpha, mp4=opaque)
  anim ID --clip NAME -o out.mp4   play a character/arms animation clip
  scene spec.json -o out.(png|mp4|mov|webm|frames/)   any composition (see README "stage spec")
  embed ID [ID..] -o embed.js   base64 data-URIs for single-file HTML (window.PROPS_EMBED)
  sheet [--cat CAT] -o sheet.jpg   contact sheet of previews
common: --bg transparent|#hex  --size 1080x1920  --az 35 --el 18 --pad 1.15 --sec 4 --fps 30 --height M --ground shadow|floor|none
"""
import argparse, base64, json, os, subprocess, sys, tempfile, shutil

KIT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CAT = json.load(open(os.path.join(KIT, "catalog.json"), encoding="utf-8"))
BY = {p["id"]: p for p in CAT["props"]}


def need(i):
    if i not in BY:
        hits = [p["id"] for p in CAT["props"] if i.lower() in p["id"] or i.lower() in p["ru"].lower()]
        sys.exit(f"нет пропа '{i}'. Похожие: {', '.join(hits[:10]) or '—'}")
    return BY[i]


def render(spec, out):
    with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False) as f:
        json.dump(spec, f)
    env = dict(os.environ, NODE_PATH=os.path.join(KIT, "node_modules"))
    r = subprocess.run([shutil.which("node") or "node", os.path.join(KIT, "tools", "render.mjs"), f.name, os.path.abspath(out)], cwd=KIT, env=env)
    if r.returncode: sys.exit("render failed")
    print(os.path.abspath(out))


def base_spec(a, props):
    w, h = map(int, a.size.lower().split("x"))
    return {"props": props, "size": [w, h], "bg": a.bg, "ground": a.ground, "fps": a.fps, "duration": a.sec,
            "camera": {"az": a.az, "el": a.el, "pad": a.pad, "fov": a.fov}}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd"); ap.add_argument("args", nargs="*")
    ap.add_argument("-o", "--out"); ap.add_argument("--cat"); ap.add_argument("--clip", default=None)
    ap.add_argument("--bg", default="transparent"); ap.add_argument("--size", default="1080x1080")
    ap.add_argument("--az", type=float, default=35); ap.add_argument("--el", type=float, default=18)
    ap.add_argument("--pad", type=float, default=1.15); ap.add_argument("--fov", type=float, default=30)
    ap.add_argument("--sec", type=float, default=4); ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--turns", type=float, default=1); ap.add_argument("--height", type=float)
    ap.add_argument("--ground", default="shadow")
    a = ap.parse_args()
    c = a.cmd

    if c == "setup":
        if not os.path.exists(os.path.join(KIT, "node_modules", "puppeteer-core")):
            subprocess.run([shutil.which("npm") or "npm", "i", "--no-audit", "--no-fund"], cwd=KIT, check=True)
        cands = [os.environ.get("CHROME", ""), "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
                 "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
                 r"C:\Program Files\Google\Chrome\Application\chrome.exe", r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
                 r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"]
        ch = next((b for b in cands if b and os.path.exists(b)), None)
        print("chrome:", ch or "!! нет Chrome — поставь Google Chrome или задай CHROME=/путь")
        print("ffmpeg:", shutil.which("ffmpeg") or "!! нет ffmpeg (нужен только для видео)")
        print(len(CAT["props"]), "props ready")
    elif c == "list":
        q = " ".join(a.args).lower()
        for p in CAT["props"]:
            if a.cat and p["cat"] != a.cat: continue
            hay = (p["id"] + " " + p["ru"] + " " + " ".join(p["tags"])).lower()
            if q and not all(w in hay for w in q.split()): continue
            s = p.get("size_m"); sz = f'{s["w"]}×{s["h"]}×{s["d"]}м' if s else "—"
            extra = (" 🎬" + str(len(p["anims"])) if p.get("anims") else "") + (" 🦴" if p.get("rigged") else "")
            print(f'{p["cat"]:11} {p["id"]:26} {sz:22} {p["mb"]:>6}MB{extra}  {p["ru"]}')
    elif c == "info":
        print(json.dumps(need(a.args[0]), ensure_ascii=False, indent=1))
    elif c == "path":
        print(os.path.join(KIT, need(a.args[0])["file"]))
    elif c == "still":
        p = need(a.args[0]); s = base_spec(a, [{"id": p["id"], **({"height": a.height} if a.height else {})}])
        s["t"] = 0.5; render(s, a.out or f"{p['id']}.png")
    elif c == "spin":
        p = need(a.args[0]); s = base_spec(a, [{"id": p["id"], "anim": a.clip if a.clip else 0}])
        s["camera"]["mode"] = "turntable"; s["camera"]["turns"] = a.turns; render(s, a.out or f"{p['id']}_spin.mov")
    elif c == "anim":
        p = need(a.args[0])
        if not p.get("anims"): sys.exit("у этого пропа нет анимаций")
        s = base_spec(a, [{"id": p["id"], "anim": a.clip or 0}]); render(s, a.out or f"{p['id']}_anim.mp4")
    elif c == "scene":
        spec = json.load(open(a.args[0])); render(spec, a.out)
    elif c == "embed":
        out = {"PROPS_EMBED": {}, "PROPS_CATALOG": {"props": []}}
        for i in a.args:
            p = need(i)
            b = base64.b64encode(open(os.path.join(KIT, p["file"]), "rb").read()).decode()
            out["PROPS_EMBED"][i] = "data:model/gltf-binary;base64," + b
            out["PROPS_CATALOG"]["props"].append(p)
        js = "".join(f"window.{k}={json.dumps(v, ensure_ascii=False)};\n" for k, v in out.items())
        open(a.out or "props_embed.js", "w").write(js)
        print(a.out or "props_embed.js", round(len(js) / 1e6, 2), "MB")
    elif c == "sheet":
        from PIL import Image, ImageDraw
        items = [p for p in CAT["props"] if not a.cat or p["cat"] == a.cat]
        T, cols = 256, 8; rows = (len(items) + cols - 1) // cols
        im = Image.new("RGB", (cols * T, rows * (T + 20)), "#111"); d = ImageDraw.Draw(im)
        for k, p in enumerate(items):
            x, y = (k % cols) * T, (k // cols) * (T + 20)
            im.paste(Image.open(os.path.join(KIT, p["preview"])).resize((T, T)), (x, y)); d.text((x + 4, y + T + 4), p["id"], fill="#ddd")
        im.save(a.out or "sheet.jpg", quality=88); print(a.out or "sheet.jpg")
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
