"""UNRL look for Manim + ready scenes. Data comes from DATA (json file), so a video needs no new code:
  DATA=job.json studio.py manim -qh manim/unrl.py Bars
Bars   {"title","items":[["имя",число],...],"suffix"}
Graph  {"title","points":[[x,y],...],"x","y","suffix"}
Count  {"title","to","suffix","prefix"}
Formula{"title","steps":["a + b","..."]}   (plain text, no LaTeX needed)"""
import json, os
from manim import *
INK, PAPER, ACC, ALT, FONT = '#0B0B0C', '#ECEBE6', '#D4FF2A', '#FF4B1F', 'Inter'
config.background_color = os.environ.get('BG', INK)
D = json.load(open(os.environ['DATA'], encoding='utf-8')) if os.environ.get('DATA') else {}
T = lambda s, size=48, color=PAPER, **k: Text(str(s), font=FONT, weight=BOLD, font_size=size, color=color, **k)
num = lambda v: f'{v:,.0f}'.replace(',', ' ')


class Base(Scene):
    def head(self, default):
        t = T(D.get('title', default), 56).to_corner(UL, buff=.7)
        if t.width > 12.5: t.scale_to_fit_width(12.5).to_corner(UL, buff=.7)
        self.play(AddTextLetterByLetter(t, time_per_char=.03) if len(t) < 40 else FadeIn(t, shift=UP * .3)); return t


class Bars(Base):
    def construct(self):
        self.head('Кто сколько поднял'); it = D.get('items', [['Лизи', 420], ['Адриана', 780], ['GoCrazy', 1250]]); m = max(v for _, v in it); suf = D.get('suffix', ' €')
        h = min(1.25, 4.6 / len(it)); anims = []
        for i, (n, v) in enumerate(it):
            y = ((len(it) - 1) / 2 - i) * (h + .25) - .6; lb = T(n, 34).next_to([-3.6, y, 0], LEFT, buff=.25)
            if lb.width > 2.9: lb.scale_to_fit_width(2.9).next_to([-3.6, y, 0], LEFT, buff=.25)
            k = ValueTracker(.001); L = 7.6 * v / m; c = ACC if v == m else PAPER
            bar = always_redraw(lambda k=k, L=L, y=y, c=c: RoundedRectangle(corner_radius=min(.14, L * k.get_value() / 2.01), width=max(.01, L * k.get_value()), height=h * .8, color=c, fill_opacity=1, stroke_width=0).move_to([-3.6 + L * k.get_value() / 2, y, 0]))
            val = always_redraw(lambda k=k, v=v, bar=bar: T(num(v * k.get_value()) + suf, 34).next_to(bar, RIGHT, buff=.25))
            self.add(bar, val); anims.append(AnimationGroup(FadeIn(lb, shift=RIGHT * .3), k.animate(rate_func=rate_functions.ease_out_expo, run_time=1.6).set_value(1)))
        self.play(LaggedStart(*anims, lag_ratio=.18)); self.wait(1)


class Graph(Base):
    def construct(self):
        self.head('Рост'); P = D.get('points', [[0, 2], [1, 3], [2, 2.5], [3, 5], [4, 9], [5, 17]]); xs, ys = zip(*P)
        ax = Axes(x_range=[min(xs), max(xs), max((max(xs) - min(xs)) / 5, 1e-6)], y_range=[0, max(ys) * 1.12, max(ys) / 4], x_length=11, y_length=4.8, axis_config={'color': GREY_D, 'include_ticks': False, 'include_tip': False}).shift(DOWN * .6)
        pts = [ax.c2p(x, y) for x, y in P]; line = VMobject(color=ACC, stroke_width=9).set_points_as_corners(pts)
        area = Polygon(*pts, ax.c2p(max(xs), 0), ax.c2p(min(xs), 0), stroke_width=0, fill_color=ACC, fill_opacity=.13); dot = Dot(pts[0], radius=.14, color=ALT)
        self.play(Create(ax), run_time=.6); self.add(dot); self.play(Create(line), MoveAlongPath(dot, line), run_time=2.2, rate_func=rate_functions.ease_in_out_cubic)
        self.play(FadeIn(area), Flash(dot, color=ALT, flash_radius=.5), FadeIn(T(num(ys[-1]) + D.get('suffix', ''), 60, ALT).next_to(dot, UL, buff=.2), scale=.5)); self.wait(1)


class Count(Base):
    def construct(self):
        self.head('Итого'); k = ValueTracker(0); to = D.get('to', 1000000)
        n = always_redraw(lambda: T(D.get('prefix', '') + num(k.get_value()) + D.get('suffix', ' €'), 150, ACC).scale_to_fit_width(min(12, max(1, len(num(k.get_value()))) * 1.35)))
        self.add(n); self.play(k.animate.set_value(to), run_time=2.2, rate_func=rate_functions.ease_out_expo); n.clear_updaters(); self.play(Circumscribe(n, color=ALT, stroke_width=8, buff=.3)); self.wait(.8)


class Formula(Base):
    def construct(self):
        self.head('Формула'); S = D.get('steps', ['идея + голос', 'идея + голос + Blender', '= ролик']); cur = T(S[0], 80)
        self.play(Write(cur))
        for s in S[1:]:
            nx = T(s, 80, ACC if s == S[-1] else PAPER); nx.scale_to_fit_width(min(12, nx.width)); self.wait(.35); self.play(TransformMatchingShapes(cur, nx, path_arc=PI / 3), run_time=1); cur = nx
        self.wait(1)
