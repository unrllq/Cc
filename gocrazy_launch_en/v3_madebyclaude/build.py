#!/usr/bin/env python3
"""V3 · MADE BY CLAUDE — the ad made itself. Paper, warm orange, electric blue."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from vlib import Job, L

J = Job(Path(__file__).resolve().parent,
        {"paper": "#EFEBE3", "ink": "#141413", "acc": "#E8763A", "alt": "#2F6BFF", "dark": "#141413"}, "GOCRAZY_v3_madebyclaude_9x16")
w, D = J.w, J.D

# 1 · this video was made by Claude. for real.
t_for, t_nob = w("for"), w("nobody")
J.bg(0, t_for, "dark")
J.kin(0, t_for, [L("THIS VIDEO", 0.05, 150, color="paper"), L("was made by", w("made") - 0.2, 130, "serif", "paper"),
                 L("CLAUDE.", w("claude") - 0.15, 280, "giant", "acc")], y=560)
J.bg(t_for, t_nob, media="toilet_a", t0=0.5, pos="50% 40%")
J.kin(t_for, t_nob, [L("for *real.*", t_for - 0.05, 150, "serif", "paper")], y=1560)

# 2 · nobody edited it. not one human.
t_i = round(w("typed") - 0.3, 3)
J.add(type="pixels", mid=t_nob, dur=0.45, cols=9, color="acc", z=80)
J.bg(t_nob, t_i, "paper")
J.kin(t_nob, t_i, [L("NOBODY", t_nob - 0.05, 190, "giant"), L("[EDITED IT.]", w("edit", t_nob) - 0.2, 120)], y=180)
J.add(type="counter", at=w("not", t_nob) - 0.3, until=t_i, from_=9, to=0, dur=0.7, size=720, color="acc", right=400, y=640, font="Anton")
J.kin(w("not", t_nob), t_i, [L("HUMANS INVOLVED", w("human") - 0.2, 46, "mono")], x=80, y=1620)

# 3 · I typed one line, and Claude did everything
t_wrote, t_gave, t_timed, t_threw = w("wrote"), w("gave"), w("timed"), w("threw")
t_dubai, t_even = w("dubai"), w("even")
J.add(type="square", mid=t_i, dur=0.45, color="ink", z=80)
J.bg(t_i, t_threw, "paper")
J.add(type="panel", at=t_i - 0.1, until=t_threw, x=80, y=150, w=920, head="claude code", headR="1 line", title="/gocrazy",
      rows=[{"k": ">", "v": "make an ad about yourself", "at": w("typed") - 0.1, "type": True},
            {"k": "01", "v": "script ✓", "at": t_wrote, "type": True}, {"k": "02", "v": "voice ✓", "at": t_gave, "type": True},
            {"k": "03", "v": "word timing ✓", "at": t_timed, "type": True}, {"k": "04", "v": "{location: dubai}", "at": t_threw, "color": "acc"}])
J.kin(t_i, t_wrote, [L("I TYPED", t_i - 0.1, 150), L("*one line.*", w("line") - 0.2, 190, "serif", "acc")], y=1150)
for a, b, word in [(t_wrote, t_gave, "SCRIPT"), (t_gave, t_timed, "VOICE")]:
    J.center(a - 0.05, b - 0.05, [L(word, a - 0.08, 300, "giant", "ink")], y=1150)
e1 = w("every", t_timed)
J.center(t_timed - 0.05, t_threw, [L("EVERY", e1 - 0.1, 190, "giant", "alt"), L("SINGLE", w("single") - 0.1, 190, "giant", "alt"),
                                    L("WORD.", w("word", t_timed) - 0.1, 190, "giant", "ink")], y=1080, gap=-10)
J.add(type="aperture", at=t_threw - 0.05, until=t_even, text="DUBAI", media="dubai_a", openAt=t_dubai - 0.25, dur=0.6, size=360, color="ink", t0=1.0, pos="36% 50%")
J.bg(t_threw - 0.05, t_even, "paper", z=0)

# 4 · whisper: even the monkey. Claude.
t_and = w("and", t_even)
J.bg(t_even, t_and, media="dubai_monkey", t0=4.3, pos="60% 50%")
J.kin(t_even, t_and, [L("even the", t_even, 100, "serif", "paper"), L("[MONKEY.]", w("monkey") - 0.15, 140),
                      L("— claude", w("claude", t_even) - 0.15, 50, "mono", "paper")], y=1440)

# 5 · and you're still editing by hand? bro.
t_bro, t_go = w("bro"), w("go", w("bro"))
J.add(type="blocks", mid=t_and, dur=0.45, rows=8, color="acc", z=80)
J.bg(t_and, t_bro, media="dolphin_b", t0=2.0, pos="50% 40%")
J.kin(t_and, t_bro, [L("STILL EDITING", w("still") - 0.15, 110, color="paper"), L("[BY HAND?]", w("hand") - 0.15, 140)], y=1480)
J.bg(t_bro - 0.03, t_go, "alt")
J.center(t_bro - 0.03, t_go, [L("BRO.", t_bro - 0.05, 460, "giant", "paper")], y=650)

# 6 · GOCRAZY: the Claude plugin for people who wanna blow up
t_blow, t_post = w("blow"), w("post")
J.add(type="square", mid=t_go, dur=0.45, color="acc", z=80)
J.bg(t_go, t_post, "acc")
J.center(t_go, t_post, [L("GOCRAZY", t_go - 0.05, 300, "giant")], y=330)
J.center(t_go, t_post, [L("the claude plugin", w("claude", t_go) - 0.2, 110, "serif"), L("for people who wanna", w("people") - 0.2, 46, "mono")], y=780)
J.center(t_go, t_post, [L("BLOW UP.", t_blow - 0.1, 270, "giant", "paper")], y=1180)
J.add(type="prop3d", at=t_blow - 0.2, until=t_post, z=60,
      rain={"ids": ["banknote", "dollar_stack", "money_roll"], "count": 30, "size": [150, 280], "at": t_blow - 0.25, "dur": 1.2, "spread": 0.6, "seed": 3})

# 7 · post more. get famous. go crazy.
t_get, t_go2 = w("get", t_post), w("go", t_post)
J.bg(t_post - 0.05, t_get, media="pinkroom_a", t0=3.0, pos="50% 40%")
J.kin(t_post - 0.05, t_get, [L("POST", t_post - 0.1, 260, "giant", "paper"), L("[MORE.]", w("more", t_post) - 0.15, 150)], y=1300)
J.bg(t_get - 0.05, t_go2, media="crowd_kiss", t0=7.0, pos="55% 50%")
J.kin(t_get - 0.05, t_go2, [L("GET", t_get - 0.1, 200, "giant", "paper"), L("famous.", w("famous", t_get) - 0.15, 230, "serif", "acc")], y=1280)
J.bg(t_go2 - 0.03, D, "dark")
J.center(t_go2 - 0.03, D, [L("GO", t_go2 - 0.05, 420, "giant", "paper"), L("CRAZY.", w("crazy", t_go2) - 0.1, 330, "giant", "acc")], y=460)
J.center(t_go2 - 0.03, D, [L("a plugin for claude · by UNRL", w("crazy", t_go2) + 0.3, 36, "mono", "paper")], y=1500)
for it in J.I:
    if "from_" in it: it["from"] = it.pop("from_")
J.save()
