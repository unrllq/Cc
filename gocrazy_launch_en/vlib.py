"""Shared helpers for the vertical (1080x1920) GOCRAZY launch spots. Times are locked to words.json."""
import json, re
from pathlib import Path

FW, FH = 1080, 1920
HOSTS = ["pinkroom_a", "pinkroom_b", "pinkroom_c", "garden_a", "garden_b", "garden_c", "dolphin_a", "dolphin_b", "dolphin_c",
         "dubai_a", "dubai_c", "dubai_monkey", "dubai_bts", "lotus_a", "lotus_b", "lotus_c", "toilet_a", "toilet_b", "crowd_kiss"]


class Job:
    def __init__(self, d, theme, name):
        self.d = Path(d)
        self.words = json.loads((self.d / "words.json").read_text())
        self.n = [re.sub(r"[^\w]", "", w["w"].lower()) for w in self.words]
        tl = json.loads((self.d / "timeline.json").read_text())
        self.tl = {"name": name, "fps": 30, "crf": 16, "size": [FW, FH], "theme": theme,
                   "audio": tl.get("audio", {"src": "voice.wav", "start": 0}), "words": "words.json",
                   "duration": tl["duration"], "media": {h: "host:" + h for h in HOSTS}, "items": []}
        self.D = tl["duration"]
        self.I = self.tl["items"]

    def w(self, prefix, after=-1.0, end=False):
        p = re.sub(r"[^\w]", "", prefix.lower())
        for wd, n in zip(self.words, self.n):
            if n.startswith(p) and wd["t0"] > after:
                return round(wd["t1" if end else "t0"], 3)
        raise SystemExit(f"word not found: {prefix!r} after {after}; words: {' '.join(self.n)}")

    def add(self, **k):
        self.I.append(k)
        return k

    # --- shorthands ---
    def bg(self, a, b, color="paper", **k):
        return self.add(type="bg", at=a, until=b, color=color, **k)

    def kin(self, a, b, lines, x=80, y=300, color="ink", **k):
        return self.add(type="kinetic", at=a, until=b, exit=False, x=x, y=y, color=color, lines=lines, **k)

    def center(self, a, b, lines, y=600, color="ink", **k):
        return self.add(type="kinetic", at=a, until=b, exit=False, align="center", y=y, color=color, lines=lines, **k)

    def tag(self, a, b, text, x=80, y=110, color="ink"):
        return self.kin(a, b, [{"text": text, "style": "mono", "size": 30, "at": a + 0.02}], x=x, y=y, color=color)

    def save(self):
        # UI widgets were designed for 16:9 — draw them at 1.5x in the vertical frame
        for it in self.I:
            if it["type"] in ("panel", "toast") and "scale" not in it:
                k = it["scale"] = 1.5
                for f in ("x", "y", "w", "step"):
                    if f in it: it[f] = round(it[f] / k, 1)
        (self.d / "timeline.json").write_text(json.dumps(self.tl, ensure_ascii=False, indent=1))
        print(self.tl["name"], "items", len(self.I), "dur", self.D)


def L(text, at, size=130, style=None, color=None, **k):
    d = {"text": text, "at": round(at, 3), "size": size}
    if style: d["style"] = style
    if color: d["color"] = color
    d.update(k)
    return d
