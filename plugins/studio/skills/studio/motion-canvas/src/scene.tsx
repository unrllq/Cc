import {Circle, Layout, Line, Rect, Txt, makeScene2D} from '@motion-canvas/2d';
import {all, chain, createRef, createRefArray, easeOutBack, sequence, waitFor} from '@motion-canvas/core';

// Demo explainer: how UNRL STUDIO works. Copy this file, change the scene, run `studio.py mc my_scene.tsx -o out.mp4`
export default makeScene2D(function* (view) {
  view.fill('#0B0B0C');
  const steps = ['СЦЕНАРИЙ', 'ГОЛОС', 'ПОЗА', 'BLENDER', 'ВИДЕО'], cards = createRefArray<Rect>(), lines = createRefArray<Line>(), title = createRef<Txt>(), dot = createRef<Circle>();
  const X = (i: number) => (i - 2) * 350;
  view.add(<Txt ref={title} text={''} y={-300} fontFamily={'Inter, sans-serif'} fontWeight={800} fontSize={96} fill={'#ECEBE6'} />);
  view.add(<Layout>
    {steps.slice(1).map((_, i) => <Line ref={lines} points={[[X(i) + 145, 0], [X(i + 1) - 145, 0]]} stroke={'#D4FF2A'} lineWidth={6} endArrow arrowSize={16} end={0} />)}
    {steps.map((s, i) => <Rect ref={cards} x={X(i)} width={290} height={150} radius={28} fill={i === 3 ? '#FF4B1F' : '#1B1B1E'} scale={0}><Txt text={s} fontFamily={'Inter, sans-serif'} fontWeight={800} fontSize={36} fill={'#ECEBE6'} /></Rect>)}
  </Layout>);
  view.add(<Circle ref={dot} size={34} fill={'#D4FF2A'} x={X(0)} y={150} opacity={0} />);
  yield* title().text('Как это работает', .8);
  yield* sequence(.22, ...cards.map((c, i) => chain(all(c.scale(1, .5, easeOutBack), ...(i ? [lines[i - 1].end(1, .35)] : [])))));
  yield* dot().opacity(1, .2);
  for (let i = 1; i < 5; i++) yield* all(dot().x(X(i), .45), cards[i].scale(1.12, .22).to(1, .22));
  yield* waitFor(.6);
});
