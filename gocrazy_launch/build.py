#!/usr/bin/env python3
"""Builds timeline.json for the GOCRAZY launch spot from words.json (word-locked)."""
import json, re
from pathlib import Path

J = Path(__file__).resolve().parent
tl = json.loads((J / "timeline.json").read_text())
words = json.loads((J / "words.json").read_text())
norm = lambda s: re.sub(r"[^\wа-яё]", "", s.lower().replace("ё", "е"))
WN = [norm(w["w"]) for w in words]


def W(prefix, after=-1.0, end=False):
    p = norm(prefix)
    for w, n in zip(words, WN):
        if n.startswith(p) and w["t0"] > after:
            return round(w["t1" if end else "t0"], 3)
    raise SystemExit(f"word not found: {prefix} after {after}")


D = tl["duration"]
I = []
add = I.append

# ---------- 1. HOOK: still editing by hand? ----------
t_ser = W("серь")
add({"type": "bg", "color": "dark", "at": 0, "until": t_ser})
add({"type": "kinetic", "at": 0, "until": t_ser, "exit": False, "x": 140, "y": 170, "color": "paper",
     "lines": [{"text": "STILL EDITING", "size": 150, "at": max(0, W("монт") - 0.35)},
               {"text": "videos", "style": "serif", "size": 230, "color": "acc", "at": W("рол") - 0.3, "dx": 6},
               {"text": "[BY HAND?]", "size": 150, "at": W("рук") - 0.3}]})
# shock: Seleba in a card, words on the right
t_list = W("сцен")
add({"type": "bg", "color": "paper", "at": t_ser, "until": t_list})
add({"type": "card", "media": "pinkroom_b", "t0": 3.0, "at": t_ser, "until": t_list, "x": 110, "y": 110, "w": 900, "h": 860,
     "r": 22, "enter": "scale", "cap": "SELEBA · REACTION"})
add({"type": "kinetic", "at": t_ser, "until": t_list, "exit": False, "x": 1090, "y": 300, "color": "ink",
     "lines": [{"text": "seriously,", "style": "serif", "size": 170, "at": t_ser - 0.1},
               {"text": "BLYAT?", "style": "giant", "size": 300, "color": "alt", "at": W("бля") - 0.15}]})

# ---------- 2. FAST LIST: the whole pipeline ----------
lst = [("сцен", "SCRIPT", "dark", "acc"), ("озв", "VOICE", "acc", "ink"), ("тайм", "TIMING", "paper", "ink"),
       ("граф", "GRAPHICS", "dark", "paper"), ("три", "3D", "alt", "ink"), ("ренд", "RENDER", "acc", "ink")]
starts = [W(k, t_list - 0.01) for k, *_ in lst]
t_now = W("тепер")
for i, (k, word, bg, fg) in enumerate(lst):
    a = starts[i] - 0.05 if i else t_list
    b = (starts[i + 1] - 0.05) if i + 1 < len(lst) else t_now
    add({"type": "bg", "color": bg, "at": a, "until": b})
    add({"type": "kinetic", "at": a, "until": b, "exit": False, "align": "center", "y": 250, "color": fg,
         "lines": [{"text": word, "style": "giant", "size": 520, "at": a + 0.01}]})
    add({"type": "kinetic", "at": a, "until": b, "exit": False, "x": 80, "y": 70, "color": fg,
         "lines": [{"text": f"0{i+1} / 06", "style": "mono", "size": 30, "at": a + 0.01}]})
    if word == "TIMING":
        add({"type": "kinetic", "at": a, "until": b, "exit": False, "align": "center", "y": 840, "color": "ink",
             "lines": [{"text": "*per word*", "style": "serif", "size": 120, "at": W("слов", a) - 0.2}]})
    if word == "3D":
        add({"type": "prop3d", "at": a, "until": b, "z": 30,
             "props": [{"id": "dollar_stack", "at": a, "x": 1520, "y": 560, "size": 420, "rot": [20, -30, 0], "motion": "pop", "spin": 120},
                       {"id": "vhs_tape", "at": a + 0.05, "x": 400, "y": 540, "size": 380, "rot": [0, 20, 0], "motion": "pop", "spin": -90}]})

# ---------- 3. ONE PLUGIN (slow) ----------
t_you = W("ты", t_now)
add({"type": "square", "mid": t_now, "dur": 0.7, "color": "ink", "z": 80})
add({"type": "bg", "color": "paper", "at": t_now, "until": t_you})
add({"type": "kinetic", "at": t_now, "until": t_you, "exit": False, "x": 130, "y": 200, "color": "ink",
     "lines": [{"text": "ALL OF IT.", "size": 150, "at": W("все", t_now) - 0.3},
               {"text": "ONE", "style": "giant", "size": 360, "color": "alt", "at": W("один", t_now) - 0.3},
               {"text": "[PLUGIN.]", "size": 150, "at": W("плаг", t_now) - 0.3}]})
add({"type": "panel", "at": t_now + 0.15, "until": t_you, "x": 1080, "y": 230, "w": 720,
     "head": "claude code", "headR": "v1.1 · 3D", "title": "/gocrazy",
     "rows": [{"k": "01", "v": "script → voice", "at": W("все", t_now), "type": True},
              {"k": "02", "v": "words → storyboard", "at": W("дел", t_now), "type": True},
              {"k": "03", "v": "3D → render", "at": W("один", t_now), "type": True},
              {"k": "OK", "v": "{master 1440p}", "at": W("плаг", t_now), "color": "acc"}]})

# ---------- 4. WHISPER: you just drop a topic -> iris into Seleba ----------
t_five = W("пять")
t_topic_e = W("тем", t_you, end=True)
add({"type": "bg", "color": "paper", "at": t_you, "until": W("голос")})
add({"type": "iris", "at": t_you, "until": W("голос"), "y": 330, "size": 170, "color": "ink", "t0": 1.0,
     "rows": [[{"t": "YOU", "at": t_you - 0.2}, {"media": "garden_b", "at": W("прост", t_you) - 0.2, "w": 2.4}, {"t": "*just*", "style": "serif", "at": W("прост", t_you) - 0.1}],
              [{"t": "DROP A [TOPIC.]", "at": W("кид", t_you) - 0.2}]],
     "expandAt": t_topic_e + 0.05, "expandDur": 0.7,
     "shrinkAt": t_five - 0.6, "shrinkDur": 0.6, "shrinkTo": {"x": 110, "y": 150, "w": 760, "h": 780, "r": 22}})
# five minutes of video
t_voice = W("голос")
add({"type": "counter", "at": t_five - 0.2, "until": t_voice, "from": 0, "to": 5, "dur": 0.5, "suffix": "", "size": 640,
     "color": "ink", "right": 520, "y": 120, "label": "", "font": "Anton"})
add({"type": "kinetic", "at": t_five - 0.1, "until": t_voice, "exit": False, "x": 1460, "y": 300, "color": "alt",
     "lines": [{"text": "MIN", "style": "giant", "size": 230, "at": W("мин") - 0.2},
               {"text": "of video", "style": "serif", "size": 110, "color": "ink", "at": W("вид", t_five) - 0.2}]})

# ---------- 5. voice / kinetic / money rain / Dubai ----------
t_kin, t_money, t_dub = W("кинет"), W("деньг"), W("я", W("деньг"))
add({"type": "blocks", "mid": t_voice, "dur": 0.5, "rows": 6, "color": "acc", "z": 80})
add({"type": "bg", "color": "dark", "at": t_voice, "until": t_money})
add({"type": "kinetic", "at": t_voice, "until": t_kin, "exit": False, "align": "center", "y": 300, "color": "paper",
     "lines": [{"text": "VOICE", "style": "giant", "size": 480, "at": t_voice + 0.02}]})
add({"type": "kinetic", "at": t_kin - 0.05, "until": t_money, "exit": False, "align": "center", "y": 240, "color": "acc",
     "lines": [{"text": "kinetic", "style": "sweep", "size": 300, "at": t_kin - 0.1},
               {"text": "TYPE", "size": 200, "color": "paper", "at": t_kin + 0.2}]})
add({"type": "bg", "color": "paper", "at": t_money, "until": t_dub})
add({"type": "kinetic", "at": t_money, "until": t_dub, "exit": False, "align": "center", "y": 330, "color": "ink",
     "lines": [{"text": "MONEY", "style": "giant", "size": 420, "at": t_money}]})
add({"type": "prop3d", "at": t_money - 0.05, "until": t_dub + 0.4, "z": 40,
     "rain": {"ids": ["banknote", "dollar_stack", "money_roll"], "count": 30, "size": [120, 260], "at": t_money - 0.1, "dur": 2.2, "spread": 1.8, "seed": 4}})
t_no = W("без")
add({"type": "bg", "media": "dubai_monkey", "t0": 3.9, "at": t_dub, "until": t_no})
add({"type": "kinetic", "at": t_dub, "until": t_no, "exit": False, "x": 80, "y": 900, "color": "paper",
     "lines": [{"text": "LIVE · DUBAI", "style": "mono", "size": 34, "at": t_dub + 0.1}]})

# ---------- 6. ANGRY: no editor, no AE, no whining ----------
b1, b2 = t_no, W("без", t_no + 0.05)
b3 = W("без", b2 + 0.05)
t_go = W("гоу")
add({"type": "pixels", "mid": t_no, "dur": 0.5, "cols": 16, "color": "ink", "z": 80})
add({"type": "bg", "color": "dark", "at": t_no, "until": t_go})
add({"type": "card", "media": "dolphin_b", "t0": 2.0, "at": t_no, "until": t_go, "x": 1110, "y": 120, "w": 700, "h": 840, "r": 22,
     "enter": "rise", "cap": "SELEBA · NO EXCUSES"})
add({"type": "kinetic", "at": t_no, "until": t_go, "exit": False, "x": 130, "y": 200, "color": "paper",
     "lines": [{"text": "NO EDITOR.", "size": 120, "at": b1 - 0.2},
               {"text": "NO AFTER", "size": 120, "at": b2 - 0.2},
               {"text": "EFFECTS.", "size": 120, "at": W("эфф", b2) - 0.2},
               {"text": "NO <<WHINING.>>", "size": 120, "at": b3 - 0.2}]})

# ---------- 7. FINALE: sign ----------
t_by, t_mind = W("плаг", t_go), W("сход")
add({"type": "blocks", "mid": t_go, "dur": 0.6, "rows": 6, "color": "acc", "z": 80})
add({"type": "bg", "color": "acc", "at": t_go, "until": D})
add({"type": "kinetic", "at": t_go, "until": D, "exit": False, "align": "center", "y": 270, "color": "ink",
     "lines": [{"text": "GOCRAZY", "style": "giant", "size": 400, "at": t_go - 0.05}]})
add({"type": "kinetic", "at": t_go, "until": D, "exit": False, "align": "center", "y": 760, "color": "ink",
     "lines": [{"text": "a claude plugin by UNRL", "style": "mono", "size": 40, "at": t_by - 0.2},
               {"text": "lose your *mind.*", "style": "serif", "size": 110, "at": t_mind - 0.2}]})

tl["items"] = I
(J / "timeline.json").write_text(json.dumps(tl, ensure_ascii=False, indent=1))
print("items", len(I), "dur", D)
for k in ["серь", "сцен", "тепер", "пять", "голос", "деньг", "без", "гоу", "сход"]:
    print(k, W(k))
