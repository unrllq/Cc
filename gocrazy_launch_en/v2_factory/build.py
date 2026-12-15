#!/usr/bin/env python3
"""V2 · CONTENT FACTORY — volume. Dark palette, acid green + hot pink."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from vlib import Job, L

J = Job(Path(__file__).resolve().parent,
        {"paper": "#F1EFEA", "ink": "#0A0A0A", "acc": "#3DFF8B", "alt": "#FF3EA5", "dark": "#0B0B0C"}, "GOCRAZY_v2_factory_9x16")
w, D = J.w, J.D

# 1 · one video a week? cute.
t_cute = w("cute")
t_what = round(w("cute", end=True) + 0.1, 3)
J.bg(0, t_what, "paper")
J.center(0, t_what, [L("1", 0.02, 700, "giant", "alt")], y=120)
J.center(0, t_what, [L("VIDEO", w("video") - 0.2, 170), L("*a week?*", w("week") - 0.2, 190, "serif")], y=1000)
J.add(type="card", media="lotus_c", t0=2.0, at=t_cute - 0.1, until=t_what, x=90, y=1340, w=900, h=480, r=28, enter="rise", cap="that's cute.", capPos="above")

# 2 · ten, twenty, thirty -> the grid fills
t_ten, t_tw, t_th, t_meet = t_what, w("20"), w("30"), w("meet")
J.add(type="blocks", mid=t_what, dur=0.45, rows=8, color="acc", z=80)
J.bg(t_what, t_meet, "dark")
for a, b, num in [(t_ten, t_tw, "10"), (t_tw, t_th, "20"), (t_th, t_meet, "30")]:
    J.center(a - 0.05, b - 0.05, [L(num, a - 0.02, 400, "giant", "acc")], y=40)
J.kin(t_th, t_meet, [L("VIDEOS / WEEK", w("videos", t_th) - 0.2, 60, "mono", "paper")], x=80, y=470)
cards = [{"media": m} for m in ["pinkroom_a", "garden_a", "dubai_c", "lotus_b", "toilet_b", "dolphin_a", "pinkroom_c", "dubai_monkey", "garden_c",
                                "dolphin_c", "lotus_a", "toilet_a"]]
J.add(type="deal", at=t_ten - 0.1, until=t_meet, cards=cards, cols=3, step=(t_meet - t_ten - 0.6) / 12, flight=0.6, aspect=1.0, gap=14,
      headroom=0.3, footroom=0.03, maxW=1040, tint="acc", radius=16)

# 3 · meet GOCRAZY, a plugin for Claude Code
t_give = w("give")
J.add(type="square", mid=t_meet, dur=0.5, color="alt", z=80)
J.bg(t_meet, t_give, "acc")
J.center(t_meet, t_give, [L("MEET", t_meet, 100), L("GOCRAZY", w("go", t_meet) - 0.1, 300, "giant")], y=430)
J.center(t_meet, t_give, [L("a plugin for", w("plug", t_meet) - 0.2, 56, "mono"), L("Claude Code", w("claude", t_meet) - 0.2, 190, "serif")], y=1000)

# 4 · you give Claude a topic
t_script = w("script")
J.bg(t_give, t_script, "paper")
J.add(type="panel", at=t_give - 0.1, until=t_script, x=80, y=260, w=920, head="claude code", headR="~/content", title="/gocrazy",
      rows=[{"k": ">", "v": "topic: rich on a toilet", "at": w("topic", t_give) - 0.3, "type": True}])
J.add(type="card", media="toilet_a", t0=1.0, at=w("topic", t_give), until=t_script, x=90, y=980, w=900, h=760, r=28, enter="rise")

# 5 · burst: the pipeline
t_vo, t_typo, t_three, t_final, t_done, t_while = w("voice"), w("typo"), w("3d"), w("final"), w("done"), w("well")
B = [(t_script, t_vo, "SCRIPT", "dark", "acc"), (t_vo, t_typo, "VOICE", "acc", "ink"), (t_typo, t_three, "TYPE", "alt", "ink"),
     (t_three, t_final, "3D", "paper", "ink"), (t_final, t_done, "RENDER", "dark", "acc")]
for i, (a, b, word, bgc, fg) in enumerate(B):
    a -= 0.05; b -= 0.05
    J.bg(a, b, bgc)
    J.center(a, b, [L(word, a + 0.01, 380 if len(word) < 6 else 300, "giant", fg)], y=620)
    J.tag(a, b, f"0{i+1} / 05", color=fg)
J.center(t_typo - 0.05, t_three - 0.05, [L("*on every word*", w("every", t_typo) - 0.2, 110, "serif")], y=1150)
J.add(type="prop3d", at=t_three - 0.05, until=t_final - 0.05, z=30,
      props=[{"id": "cash_register", "at": t_three - 0.05, "x": 540, "y": 1350, "size": 560, "rot": [15, -35, 0], "motion": "pop", "spin": 70}])
J.bg(t_done - 0.05, t_while, "paper")
J.kin(t_done - 0.05, t_while, [L("DONE IN", t_done - 0.1, 160), L("minutes.", w("minutes") - 0.2, 260, "serif", "alt")], y=600)

# 6 · whisper: while you sleep, Claude is editing
t_more = w("more")
J.add(type="pixels", mid=t_while, dur=0.45, cols=9, color="ink", z=80)
J.bg(t_while, t_more, "dark")
J.add(type="card", media="lotus_a", t0=2.0, at=t_while, until=t_more, x=90, y=160, w=900, h=900, r=28, enter="scale")
J.kin(t_while, t_more, [L("while you", t_while, 110, "serif", "paper"), L("SLEEP,", w("sleep") - 0.2, 200, "giant", "paper"),
                        L("[CLAUDE IS EDITING.]", w("claude", t_while) - 0.2, 80)], y=1150)
J.add(type="pill", at=w("edit", t_while), until=t_more, text="rendering · 742 / 786 frames", x=80, y=1720, bg="acc", color="ink", size=34, dot=True)

# 7 · more videos, more views, more money
t_m2, t_m3, t_go = w("more", t_more + 0.05), w("more", w("more", t_more + 0.05) + 0.05), w("go", t_more)
J.bg(t_more, t_m2, "dark")
J.add(type="spread", at=t_more - 0.15, until=t_m2, spreadAt=t_more - 0.05, dur=0.45, cw=300, ch=400, seed=4,
      images=["pinkroom_a", "garden_a", "dubai_c", "lotus_b", "toilet_b", "dolphin_a", "pinkroom_c", "garden_c"],
      targets=[[-300, -640, -8, 0.95], [300, -600, 7, 0.9], [-320, -180, 5, 1.0], [310, -150, -6, 0.95],
               [0, -420, -3, 0.85], [0, 40, 4, 0.8], [-330, 200, -5, 0.7], [330, 210, 6, 0.7]])
J.center(t_more, t_m2, [L("MORE", t_more - 0.05, 200, "giant", "paper"), L("videos.", w("videos", t_more) - 0.2, 200, "serif", "acc")], y=1300)
J.bg(t_m2, t_m3, "acc")
J.center(t_m2, t_m3, [L("MORE", t_m2 - 0.05, 200, "giant"), L("views.", w("views") - 0.2, 200, "serif")], y=1250)
J.add(type="counter", at=t_m2, until=t_m3, from_=0, to=1000000, dur=0.7, size=230, commas=True, color="ink", right=60, y=420, font="Anton")
J.bg(t_m3, t_go, "paper")
J.center(t_m3, t_go, [L("MORE", t_m3 - 0.05, 260, "giant"), L("MONEY.", w("money") - 0.15, 300, "giant", "alt")], y=650)
J.add(type="prop3d", at=t_m3 - 0.3, until=t_go + 0.5, z=60,
      rain={"ids": ["banknote", "dollar_stack", "money_roll"], "count": 40, "size": [150, 280], "at": t_m3 - 0.3, "dur": 1.3, "spread": 0.9, "seed": 9})

# 8 · finale
J.add(type="blocks", mid=t_go, dur=0.5, rows=8, color="acc", z=80)
J.bg(t_go, D, "dark")
J.center(t_go, D, [L("GOCRAZY", t_go - 0.05, 300, "giant", "acc")], y=560)
J.center(t_go, D, [L("a content factory", w("content") - 0.2, 120, "serif", "paper"), L("[INSIDE CLAUDE.]", w("claude", t_go) - 0.2, 110)], y=1000)
for it in J.I:
    if "from_" in it: it["from"] = it.pop("from_")
J.save()
