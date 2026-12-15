#!/usr/bin/env python3
"""V1 · FAME — 'You wanna be famous?' Brand palette: paper / lime / orange."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from vlib import Job, L

J = Job(Path(__file__).resolve().parent,
        {"paper": "#ECEBE6", "ink": "#0A0A0A", "acc": "#D4FF2A", "alt": "#FF4B1F", "dark": "#0B0B0C"}, "GOCRAZY_v1_fame_9x16")
w, D = J.w, J.D

# 1 · hook: crowd loves her
t_act, t_then = w("actually"), w("then")
J.bg(0, t_act, media="crowd_kiss", t0=1.0, pos="55% 50%")
J.kin(0, t_act, [L("WANNA BE", 0.05, 120, color="paper"), L("famous?", w("famous") - 0.25, 230, "serif", "acc")], y=1330)
J.bg(t_act, t_then, "paper")
J.center(t_act, t_then, [L("ACTUALLY", t_act, 120), L("FUCKING", w("fuck", t_act) - 0.15, 300, "giant", "alt"),
                          L("FAMOUS?", w("famous", t_act) - 0.15, 300, "giant")], y=430)

# 2 · stop posting once a month
t_fam2 = w("famous", t_then)
J.add(type="pixels", mid=t_then, dur=0.45, cols=9, color="ink", z=80)
J.bg(t_then, t_fam2, "dark")
J.kin(t_then, t_fam2, [L("STOP", t_then - 0.05, 260, "giant", "paper"), L("POSTING", w("post", t_then) - 0.2, 220, "giant", "paper"),
                       L("once a *month.*", w("month") - 0.3, 120, "serif", "acc")], y=420)
J.add(type="pill", at=w("once", t_then), until=t_fam2, text="last post · 34 days ago", x=80, y=1380, bg="alt", color="ink", size=40, dot=True)

# 3 · famous people post every day -> burst
t_every, t_reels, t_five, t_so = w("every", t_fam2), w("reel"), w("5"), w("so", w("videos"))
t_yt = round((t_reels + t_five) / 2, 3)
J.bg(t_fam2, t_reels, "paper")
J.kin(t_fam2, t_reels, [L("FAMOUS PEOPLE", t_fam2 - 0.1, 100), L("POST", w("post", t_fam2) - 0.15, 300, "giant", "alt"),
                        L("[EVERY SINGLE]", t_every - 0.15, 110), L("DAY.", w("day", t_every) - 0.15, 360, "giant")], y=300)
burst = [(t_reels, t_yt, "REELS", "acc", "ink", "pinkroom_a"), (t_yt, t_five, "SHORTS", "alt", "ink", "lotus_b"), (t_five, t_so, "5 MIN", "paper", "ink", "garden_a")]
for a, b, word, bgc, fg, host in burst:
    a -= 0.05
    J.bg(a, b, bgc)
    J.center(a, b, [L(word, a + 0.01, 300 if len(word) < 7 else 250, "giant", fg)], y=170)
    J.add(type="card", media=host, t0=4.0, at=a, until=b, x=90, y=600, w=900, h=1120, r=28, enter="none")
J.kin(t_five - 0.05, t_so, [L("videos", w("videos") - 0.15, 150, "serif", "alt")], x=110, y=1690)

# 4 · whisper: cheat code
t_go = w("go", t_so)
J.add(type="square", mid=t_so, dur=0.5, color="acc", z=80)
J.bg(t_so, t_go, media="garden_b", t0=3.0, pos="50% 40%")
J.kin(t_so, t_go, [L("here's the", w("here", t_so) - 0.1, 90, "serif", "paper"), L("[CHEAT CODE.]", w("cheat") - 0.15, 130)], y=1440)

# 5 · GOCRAZY · a plugin for Claude
t_you = w("you", t_go)
J.add(type="blocks", mid=t_go, dur=0.5, rows=8, color="ink", z=80)
J.bg(t_go, t_you, "acc")
J.center(t_go, t_you, [L("GOCRAZY", t_go - 0.05, 300, "giant"), L("a plugin for", w("for", t_go) - 0.2, 60, "mono")], y=460)
J.center(t_go, t_you, [L("Claude", w("claude", t_go) - 0.2, 300, "serif")], y=950)
J.add(type="pill", at=w("claude", t_go), until=t_you, text="claude code · /gocrazy", x=300, y=1420, bg="ink", color="acc", size=36, dot=True)

# 6 · the pipeline: you type one topic, Claude does the rest
t_writes, t_rec, t_build, t_drops, t_rend, t_no = w("writes"), w("records"), w("builds"), w("drops"), w("renders"), w("no", w("renders"))
J.bg(t_you, t_no, "paper")
J.add(type="panel", at=t_you, until=t_no, x=80, y=150, w=920, head="claude code", headR="gocrazy v1.1", title="/gocrazy *topic*",
      rows=[{"k": "01", "v": "script", "at": t_writes, "type": True}, {"k": "02", "v": "voice · zlata", "at": t_rec, "type": True},
            {"k": "03", "v": "graphics + 3D", "at": t_build, "type": True}, {"k": "04", "v": "money from the sky", "at": t_drops, "type": True},
            {"k": "OK", "v": "{render 1440p}", "at": t_rend, "color": "acc"}])
J.kin(t_you, t_writes, [L("YOU TYPE", t_you - 0.1, 130), L("*one* topic.", w("topic", t_you) - 0.2, 170, "serif", "alt")], y=1100)
steps = [(t_writes, t_rec, "SCRIPT"), (t_rec, t_build, "VOICE"), (t_build, t_drops, "GRAPHICS"), (t_drops, t_rend, "MONEY"), (t_rend, t_no, "RENDER")]
for a, b, word in steps:
    J.center(a - 0.05, b - 0.05, [L(word, a - 0.08, 230 if len(word) < 7 else 190, "giant", "alt" if word == "MONEY" else "ink")], y=1150)
J.add(type="prop3d", at=t_drops - 0.4, until=t_rend + 1.2, z=60,
      rain={"ids": ["banknote", "dollar_stack", "money_roll"], "count": 40, "size": [150, 280], "at": t_drops - 0.4, "dur": 1.4, "spread": 1.2, "seed": 5})

# 7 · no editor, no AE, no excuses
t_inst = w("install")
n2, n3 = w("no", t_no + 0.05), w("no", w("no", t_no + 0.05) + 0.05)
J.add(type="pixels", mid=t_no, dur=0.45, cols=9, color="ink", z=80)
J.bg(t_no, t_inst, "dark")
J.add(type="card", media="dolphin_b", t0=2.0, at=t_no, until=t_inst, x=90, y=110, w=900, h=980, r=28, enter="rise", pos="50% 40%")
J.kin(t_no, t_inst, [L("NO EDITOR.", t_no - 0.15, 104, color="paper"), L("NO AFTER EFFECTS.", n2 - 0.15, 86, color="paper"),
                     L("NO <<EXCUSES.>>", n3 - 0.15, 120, color="paper")], y=1180)

# 8 · install -> notifications -> famous
t_get = w("get", t_inst)
J.bg(t_inst, t_get, media="crowd_kiss", t0=6.0, pos="50% 50%")
J.add(type="toast", at=t_inst, until=t_get, x=110, y=110, w=860, step=150,
      items=[{"at": t_inst + 0.05, "title": "Instagram", "body": "+48,210 new followers", "icon": "♥", "iconBg": "alt", "iconColor": "paper"},
             {"at": t_inst + 0.35, "title": "YouTube", "body": "Your video hit {2.1M views}", "icon": "▶", "iconBg": "ink", "iconColor": "acc"},
             {"at": t_inst + 0.65, "title": "Inbox", "body": "Brand deal · $12,000", "icon": "$", "iconBg": "acc", "iconColor": "ink"}])
J.kin(t_inst, t_get, [L("INSTALL", t_inst - 0.1, 150, "giant", "paper"), L("[GOCRAZY.]", w("go", t_inst) - 0.1, 150)], y=1450)
J.add(type="blocks", mid=t_get - 0.05, dur=0.45, rows=8, color="acc", z=80)
J.bg(t_get - 0.05, D, "acc")
J.center(t_get - 0.05, D, [L("GOCRAZY", t_get - 0.1, 300, "giant")], y=560)
J.center(t_get - 0.05, D, [L("go get", t_get - 0.05, 120, "serif"), L("[FAMOUS.]", w("famous", t_get) - 0.15, 150),
                           L("a plugin for claude", w("famous", t_get) + 0.4, 40, "mono")], y=1000)
J.save()
